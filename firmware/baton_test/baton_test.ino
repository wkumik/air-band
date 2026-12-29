// Motor choir, stage 0: the baton. XIAO nRF52840 Sense, no motors, no wiring.
// Sends over USB at ~100 Hz:  B,<pitch deg>,<roll deg>,<turn rate deg/s>,<flick count>
//     ...,<x rate>,<y rate>,<z rate>,<acceleration g>
//   pitch: elevation of the board's long (X) axis. roll: rotation around that axis.
// LED: green = running, blue = just flicked, blinking red = motion sensor not found.
#include <Adafruit_TinyUSB.h>
#include <Wire.h>
#include <initializer_list>

const uint8_t IMU = 0x6A;
const float FLICK_DPS = 450;            // how sharp a flick has to be
const uint32_t FLICK_GAP_MS = 700;      // one flick counts once

float bias[3] = {0, 0, 0};              // gyro offset, learned while the board lies still
float gx = 0, gy = 0, gz = 1;           // gravity direction in board axes
uint32_t lastUs, lastFlick = 0, flicks = 0;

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
