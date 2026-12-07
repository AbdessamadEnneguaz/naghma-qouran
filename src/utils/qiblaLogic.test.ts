import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeQiblaBearing,
  computeQiblaDelta,
  computeTiltCompensatedHeading,
  getRotationGuidance,
  normalizeDegrees,
  smoothHeadingAngle,
} from './qiblaLogic';

test('computeQiblaBearing returns accurate bearings for Makkah, Casablanca, London, and Sylhet', () => {
  const casa = computeQiblaBearing(33.5731, -7.5898);
  assert.ok(casa >= 92 && casa <= 98, `Expected Casablanca ~95°, got ${casa}`);

  const london = computeQiblaBearing(51.5074, -0.1278);
  assert.ok(london >= 117 && london <= 121, `Expected London ~119°, got ${london}`);

  const sylhet = computeQiblaBearing(24.8949, 91.8687);
  assert.ok(sylhet >= 274 && sylhet <= 280, `Expected Sylhet ~277°, got ${sylhet}`);

  const nyc = computeQiblaBearing(40.7128, -74.006);
  assert.ok(nyc >= 56 && nyc <= 61, `Expected New York ~58°, got ${nyc}`);
});

test('computeQiblaDelta and getRotationGuidance identify left, right, and aligned states', () => {
  assert.equal(computeQiblaDelta(257, 32), -135);
  const left = getRotationGuidance(257, 32);
  assert.equal(left.direction, 'left');
  assert.equal(left.labelEn, 'Rotate the phone 135° to the left');

  const right = getRotationGuidance(120, 45);
  assert.equal(right.direction, 'right');
  assert.equal(right.labelEn, 'Rotate the phone 75° to the right');

  const aligned = getRotationGuidance(95, 93);
  assert.equal(aligned.isAligned, true);
  assert.equal(aligned.direction, 'aligned');
});

test('computeTiltCompensatedHeading handles flat, upright, and screen-rotated orientations', () => {
  // Flat facing North (alpha=0) -> 0°
  const flatNorth = Math.round(computeTiltCompensatedHeading({alpha: 0, beta: 0, gamma: 0}));
  assert.equal(flatNorth, 0);

  // Flat facing East (alpha=270) -> 90°
  const flatEast = Math.round(computeTiltCompensatedHeading({alpha: 270, beta: 10, gamma: 0}));
  assert.equal(flatEast, 90);

  // Upright facing East (beta=85, alpha=270, gamma=0) -> ~90°
  const uprightEast = Math.round(computeTiltCompensatedHeading({alpha: 270, beta: 85, gamma: 0}));
  assert.ok(Math.abs(uprightEast - 90) <= 2, `Expected upright East ~90°, got ${uprightEast}`);

  // Landscape screen rotation (+90° screenAngle when pointing North -> 90°)
  const rotatedScreen = Math.round(
    computeTiltCompensatedHeading({alpha: 0, beta: 0, gamma: 0, screenAngle: 90})
  );
  assert.equal(rotatedScreen, 90);
});

test('smoothHeadingAngle avoids 359->0 backward spin and normalizes display heading', () => {
  assert.equal(normalizeDegrees(-15), 345);
  const first = smoothHeadingAngle(null, 358);
  assert.equal(first.displayHeadingDeg, 358);

  const crossed = smoothHeadingAngle(first.unwrappedDeg, 2, 0.5);
  // Shortest delta from 358 to 2 is +4; 50% step -> 360 unwrapped -> 0° display
  assert.ok(crossed.unwrappedDeg > 359 && crossed.unwrappedDeg < 362);
  assert.equal(crossed.displayHeadingDeg, 0);
});

