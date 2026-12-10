import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adjustForBack, levelFactor, nameError, personalize, scaleExercise } from './personalize.ts';

test('beginners get fewer reps and shorter holds', () => {
  assert.equal(scaleExercise('Dead Bug 3×12', levelFactor('New to core training')), 'Dead Bug 3×9');
  assert.equal(scaleExercise('Plank 3×40s', 0.75), 'Plank 3×30s');
});
test('regular trainers get more', () => {
  assert.equal(scaleExercise('Crunch 3×15', 1.2), 'Crunch 3×18');
});
test('back pain swaps leg raises', () => {
  assert.equal(adjustForBack('Leg Raise 3×10', 'Yes'), 'Dead Bug 3×10');
  assert.equal(adjustForBack('Leg Raise (bent) 3×8', 'Yes'), 'Dead Bug 3×8');
  assert.equal(adjustForBack('Leg Raise 3×10', 'No'), 'Leg Raise 3×10');
});
test('personalize keeps the list length', () => {
  assert.equal(personalize(['Plank 3×20s', 'Leg Raise 3×10'], { level: 'Some experience', backPain: 'Yes' }).length, 2);
});
test('name validation', () => {
  assert.equal(nameError(''), 'Please enter your first name.');
  assert.ok(nameError('1'));
  assert.equal(nameError('Ana'), null);
});
