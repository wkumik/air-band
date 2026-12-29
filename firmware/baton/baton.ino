// Air Band baton: XIAO nRF52840 Sense. No wiring.
// Sends its movement ~104 times a second, over USB as text and over Bluetooth as small packets.
// The microphone works over Bluetooth, and only while the page asks for it.
//
// USB line:   B,<pitch deg>,<roll deg>,<turn rate deg/s>,<flick count>,<x rate>,<y rate>,<z rate>,<acceleration g>
//   pitch: elevation of the board's long (X) axis. roll: rotation around that axis.
// Bluetooth:  motion   1 to 13 readings of 18 bytes, little endian: ms, pitch x100, roll x100, rate, flicks, x x10, y x10, z x10, g x1000
//             sound    164 bytes: counter, ADPCM step, ADPCM start value (2 bytes), 320 samples at 16 kHz in 4 bits each
//             control  write 1 to switch the microphone on, 0 to switch it off
// Light: green blinking = waiting for a connection, green = connected, blue = just flicked,
//        red = microphone on, red blinking = motion sensor not found.
#include <Adafruit_TinyUSB.h>
#include <Wire.h>
#include <PDM.h>
#include <bluefruit.h>
#include <initializer_list>

const uint8_t IMU = 0x6A;
const float FLICK_DPS = 450;            // how sharp a flick has to be
const uint32_t FLICK_GAP_MS = 700;      // one flick counts once

float bias[3] = {0, 0, 0};              // gyro offset, learned while the board lies still
float gx = 0, gy = 0, gz = 1;           // gravity direction in board axes
uint32_t lastUs, lastFlick = 0, flicks = 0;

void led(int pin, bool on);

// ---- Bluetooth. The page looks for this service.
BLEService service("a17ba000-5a1e-4c0b-9a57-3d2f6c1e8b40");
BLECharacteristic motion("a17ba001-5a1e-4c0b-9a57-3d2f6c1e8b40");
BLECharacteristic sound("a17ba002-5a1e-4c0b-9a57-3d2f6c1e8b40");
BLECharacteristic control("a17ba003-5a1e-4c0b-9a57-3d2f6c1e8b40");
volatile bool micWanted = false;
bool micOn = false;

// ---- microphone: the interrupt fills a ring, a task packs and sends it
const int BLOCK = 320;                  // 20 ms
const uint16_t RING = 4096;             // a power of two
int16_t ring[RING];
volatile uint16_t head = 0;
uint16_t tail = 0;

void onSound() {
  static int16_t b[256];
  int n = PDM.read(b, min(PDM.available(), (int)sizeof(b))) / 2;
  for (int i = 0; i < n; i++) ring[(head + i) & (RING - 1)] = b[i];
  head = head + n;
}

const int16_t STEPS[89] = {7,8,9,10,11,12,13,14,16,17,19,21,23,25,28,31,34,37,41,45,50,55,60,66,73,80,88,97,107,118,130,143,157,173,190,209,230,253,279,307,337,371,408,449,494,544,598,658,724,796,876,963,1060,1166,1282,1411,1552,1707,1878,2066,2272,2499,2749,3024,3327,3660,4026,4428,4871,5358,5894,6484,7132,7845,8630,9493,10442,11487,12635,13899,15289,16818,18500,20350,22385,24623,27086,29794,32767};
const int8_t MOVE[8] = {-1, -1, -1, -1, 2, 4, 6, 8};
int guess = 0, stepAt = 0;

uint8_t squeeze(int s) {                // one sample to 4 bits (IMA ADPCM)
  int step = STEPS[stepAt], d = s - guess, code = 0, got = step >> 3;
  if (d < 0) { code = 8; d = -d; }
  if (d >= step) { code |= 4; d -= step; got += step; }
  if (d >= step >> 1) { code |= 2; d -= step >> 1; got += step >> 1; }
  if (d >= step >> 2) { code |= 1; got += step >> 2; }
  guess = constrain(guess + (code & 8 ? -got : got), -32768, 32767);
  stepAt = constrain(stepAt + MOVE[code & 7], 0, 88);
  return code;
}

void runMic() {
  bool want = micWanted && Bluefruit.connected();
  if (want != micOn) {
    if (want) {
      head = tail = 0; guess = stepAt = 0;
      PDM.setBufferSize(512);
      PDM.onReceive(onSound);
      micOn = PDM.begin(1, 16000);
      PDM.setGain(40);
    } else { PDM.end(); micOn = false; }
    led(LED_RED, micOn);
  }
  if (!micOn) return;
  uint16_t have = head - tail;
  if (have > RING - 512) { tail = head - BLOCK; have = BLOCK; }     // the link was stuck: skip ahead
  if (have < BLOCK) return;
  static uint8_t p[4 + BLOCK / 2], count = 0;
  p[0] = count++; p[1] = stepAt; p[2] = guess & 255; p[3] = (guess >> 8) & 255;
  for (int i = 0; i < BLOCK; i += 2) {
    uint8_t a = squeeze(ring[(tail + i) & (RING - 1)]), b = squeeze(ring[(tail + i + 1) & (RING - 1)]);
    p[4 + i / 2] = a | b << 4;
  }
  tail += BLOCK;
  BLEConnection *c = Bluefruit.Connection(Bluefruit.connHandle());
  if (c && c->getMtu() >= sizeof(p) + 3) sound.notify(p, sizeof(p));
}

// Sending waits when the radio is busy, so it happens here and never holds up the motion sensor.
struct Reading { int16_t v[9]; };
QueueHandle_t readings;
void sendMotion(void *) {
  static Reading r[13];
  for (;;) {
    if (!xQueueReceive(readings, &r[0], portMAX_DELAY)) continue;
    int n = 1;
    BLEConnection *c = Bluefruit.Connection(Bluefruit.connHandle());
    int most = c ? min(13, (c->getMtu() - 3) / 18) : 1;
    while (n < most && xQueueReceive(readings, &r[n], 0)) n++;
    if (c) motion.notify(r, n * sizeof(Reading));
  }
}
void sendSound(void *) { for (;;) { runMic(); delay(4); } }

void onConnect(uint16_t h) {
  BLEConnection *c = Bluefruit.Connection(h);
  c->requestPHY();
  c->requestDataLengthUpdate();
  c->requestMtuExchange(247);
  c->requestConnectionParameter(6);              // 7.5 ms, if the other side agrees
}
void onDisconnect(uint16_t, uint8_t) { micWanted = false; }
void onControl(uint16_t, BLECharacteristic *, uint8_t *d, uint16_t n) { if (n) micWanted = d[0] == 1; }

void startBluetooth() {
  Bluefruit.autoConnLed(false);
  Bluefruit.configPrphConn(247, 6, 8, 1);        // room for sound and movement in one go
  Bluefruit.begin();
  Bluefruit.setTxPower(4);
  Bluefruit.setName("Air Band");
  Bluefruit.Periph.setConnInterval(6, 12);       // 7.5 to 15 ms
  Bluefruit.Periph.setConnectCallback(onConnect);
  Bluefruit.Periph.setDisconnectCallback(onDisconnect);
  service.begin();
  motion.setProperties(CHR_PROPS_NOTIFY);
  motion.setPermission(SECMODE_OPEN, SECMODE_NO_ACCESS);
  motion.setMaxLen(13 * sizeof(Reading));
  motion.begin();
  sound.setProperties(CHR_PROPS_NOTIFY);
  sound.setPermission(SECMODE_OPEN, SECMODE_NO_ACCESS);
  sound.setMaxLen(4 + BLOCK / 2);
  sound.begin();
  control.setProperties(CHR_PROPS_WRITE);
  control.setPermission(SECMODE_NO_ACCESS, SECMODE_OPEN);
  control.setMaxLen(1);
  control.setWriteCallback(onControl);
  control.begin();
  readings = xQueueCreate(40, sizeof(Reading));
  xTaskCreate(sendMotion, "motion", 512, NULL, TASK_PRIO_NORMAL, NULL);
  xTaskCreate(sendSound, "sound", 512, NULL, TASK_PRIO_LOW, NULL);
  Bluefruit.Advertising.addFlags(BLE_GAP_ADV_FLAGS_LE_ONLY_GENERAL_DISC_MODE);
  Bluefruit.Advertising.addService(service);
  Bluefruit.ScanResponse.addName();
  Bluefruit.Advertising.restartOnDisconnect(true);
  Bluefruit.Advertising.setInterval(64, 244);    // 40 ms, then 152 ms
  Bluefruit.Advertising.start(0);
}

void led(int pin, bool on) { digitalWrite(pin, on ? LOW : HIGH); }  // LEDs are active low

bool writeReg(uint8_t r, uint8_t v) {
  Wire1.beginTransmission(IMU);
  Wire1.write(r);
  Wire1.write(v);
  return Wire1.endTransmission() == 0;
}

bool readRegs(uint8_t r, uint8_t *b, uint8_t n) {
  Wire1.beginTransmission(IMU);
  Wire1.write(r);
  if (Wire1.endTransmission(false) != 0) return false;
  if (Wire1.requestFrom(IMU, n) != n) return false;
  for (uint8_t i = 0; i < n; i++) b[i] = Wire1.read();
  return true;
}

bool startImu() {
  uint8_t id = 0;
  if (!readRegs(0x0F, &id, 1) || (id != 0x6A && id != 0x69)) return false;
  return writeReg(0x12, 0x44)           // whole samples only, auto-increment
      && writeReg(0x10, 0x48)           // accelerometer 104 Hz, +-4 g
      && writeReg(0x11, 0x48);          // gyro 104 Hz, +-1000 deg/s
}

void setup() {
  for (int p : {LED_RED, LED_GREEN, LED_BLUE}) { pinMode(p, OUTPUT); led(p, false); }
  Serial.begin(115200);
  pinMode(PIN_LSM6DS3TR_C_POWER, OUTPUT);
  // This pin powers the sensor, so it needs the high-drive setting (P1.08, H0H1).
  NRF_P1->PIN_CNF[8] = (NRF_P1->PIN_CNF[8] & ~GPIO_PIN_CNF_DRIVE_Msk)
                     | (GPIO_PIN_CNF_DRIVE_H0H1 << GPIO_PIN_CNF_DRIVE_Pos);
  digitalWrite(PIN_LSM6DS3TR_C_POWER, HIGH);
  delay(100);
  Wire1.begin();
  Wire1.setClock(400000);
  while (!startImu()) {
    Serial.println("E,motion sensor not found");
    led(LED_RED, true); delay(150);
    led(LED_RED, false); delay(350);
  }
  startBluetooth();
  led(LED_GREEN, true);
  lastUs = micros();
}

void loop() {
  uint8_t st, b[12];
  if (!readRegs(0x1E, &st, 1) || (st & 3) != 3) { delay(1); return; }
  if (!readRegs(0x22, b, 12)) return;
  int16_t v[6];
  for (int i = 0; i < 6; i++) v[i] = (int16_t)(b[2 * i] | (b[2 * i + 1] << 8));

  uint32_t now = micros();
  float dt = min((now - lastUs) * 1e-6f, 0.05f);
  lastUs = now;

  float dps[3], w[3], a[3];
  for (int i = 0; i < 3; i++) {
    dps[i] = v[i] * 0.035f - bias[i];
    w[i] = dps[i] * DEG_TO_RAD;
    a[i] = v[i + 3] * 0.000122f;        // g
  }

  static uint16_t still = 0;
  bool calm = true;
  for (int i = 0; i < 3; i++) if (fabsf(v[i] * 0.035f) > 10 || fabsf(dps[i]) > 8) calm = false;
  still = calm ? min(still + 1, 1000) : 0;
  if (still > 50) for (int i = 0; i < 3; i++) bias[i] += 0.02f * dps[i];

  // Turn the gravity vector with the gyro, then pull it slowly towards the accelerometer,
  // but only when the board isn't being shaken.
  float nx = gx - (w[1] * gz - w[2] * gy) * dt;
  float ny = gy - (w[2] * gx - w[0] * gz) * dt;
  float nz = gz - (w[0] * gy - w[1] * gx) * dt;
  float m = sqrtf(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
  if (m > 0.8f && m < 1.2f) {
    float k = millis() < 1500 ? 0.3f : 0.02f;   // settle fast after power-up
    nx += k * (a[0] / m - nx);
    ny += k * (a[1] / m - ny);
    nz += k * (a[2] / m - nz);
  }
  float n = sqrtf(nx * nx + ny * ny + nz * nz);
  if (n < 0.01f) return;
  gx = nx / n; gy = ny / n; gz = nz / n;

  float pitch = asinf(constrain(gx, -1.0f, 1.0f)) * RAD_TO_DEG;
  float roll = atan2f(gy, gz) * RAD_TO_DEG;
  float rate = sqrtf(dps[0] * dps[0] + dps[1] * dps[1] + dps[2] * dps[2]);

  uint32_t ms = millis();
  if (rate > FLICK_DPS && ms - lastFlick > FLICK_GAP_MS) { flicks++; lastFlick = ms; }
  led(LED_BLUE, flicks && ms - lastFlick < 200);

  led(LED_GREEN, Bluefruit.connected() || Serial || ms % 1200 < 120);

  if (Bluefruit.connected()) {
    Reading d = {{(int16_t)(uint16_t)ms, (int16_t)(pitch * 100), (int16_t)(roll * 100), (int16_t)rate, (int16_t)flicks,
                    (int16_t)(dps[0] * 10), (int16_t)(dps[1] * 10), (int16_t)(dps[2] * 10), (int16_t)(m * 1000)}};
    xQueueSend(readings, &d, 0);
  }
  if (Serial) {
    Serial.print("B,");
    Serial.print(pitch, 1); Serial.print(',');
    Serial.print(roll, 1); Serial.print(',');
    Serial.print(rate, 0); Serial.print(',');
    Serial.print(flicks);
    for (int i = 0; i < 3; i++) { Serial.print(','); Serial.print(dps[i], 0); }
    Serial.print(',');
    Serial.println(m, 2);
  }
}
