// Colours and small helpers the scenes share.
import { clamp } from '../play/players.js';

export const R = Math.PI / 180;
export const BODY = { c: '#dcb07c', r: .42, w: 1 }, JOINT = { c: '#a56a3a', r: .4, w: 1 }, STEEL = { c: '#d5d8dc', r: .2, m: 1 }, BRASS = { c: '#b9822f', r: .3, m: 1 }, BLACK = { c: '#1b191e', r: .38 }, IVORY = { c: '#e9e2d2', r: .3 }, STRING = { c: '#e9e4d4', r: .3, m: .6 }, RUBBER = { c: '#201d20', r: .85 };
export const point = (h, p) => [-Math.sin(h * R) * Math.cos(p * R), Math.sin(p * R), -Math.cos(h * R) * Math.cos(p * R)];
export const tint = (h, k) => '#' + [1, 3, 5].map(i => Math.round(clamp(parseInt(h.slice(i, i + 2), 16) * k, 0, 255)).toString(16).padStart(2, '0')).join('');
export const mixc = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
export const lit = (m, k, c) => k > 0 ? { ...m, c: mixc(m.c, c, Math.min(1, .35 + k * .65)), g: k * .75, m: (m.m || 0) * (1 - k * .5) } : m;   // k: 0 = quiet, 1 = just played
export function easeTo(self, n, v, q) { const s = self.s; s[n] = s[n] == null ? v : s[n] + (v - s[n]) * (1 - (1 - q) ** (self.dt * 60)); }
