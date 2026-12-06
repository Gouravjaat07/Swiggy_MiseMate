import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHash, parseHashParam, buildHash, ROUTES, routeDef } from './router';

test('router parses hashes to known routes', () => {
  assert.equal(parseHash('#/plan'), 'plan');
  assert.equal(parseHash('#/auto-order'), 'auto-order');
  assert.equal(parseHash('#/orders/slots?tab=1'), 'orders');
});

test('router falls back safely for unknown or legacy hashes', () => {
  assert.equal(parseHash(''), 'home');
  assert.equal(parseHash('#/'), 'home');
  assert.equal(parseHash('#/nope'), 'home');
  assert.equal(parseHash('#/settings'), 'profile');
});

test('router builds stable hashes and resolves definitions', () => {
  assert.equal(buildHash('catalog'), '#/catalog');
  assert.equal(routeDef('budget').group, 'food');
  assert.equal(routeDef('admin').adminOnly, true);
  assert.equal(ROUTES.length, 19);
});

test('commerce routes stay hidden from navigation chrome', () => {
  for (const id of ['onboarding', 'restaurant', 'checkout', 'track', 'success']) {
    assert.equal(routeDef(id as 'home').hidden, true);
  }
  assert.equal(routeDef('home').hidden, undefined);
});

test('auth routes resolve explicitly without disturbing the home default', () => {
  assert.equal(parseHash('#/login'), 'login');
  assert.equal(parseHash('#/register'), 'register');
  assert.equal(parseHash(''), 'home');
  assert.equal(parseHash('#/'), 'home');
  assert.equal(routeDef('login').hidden, true);
  assert.equal(routeDef('register').hidden, true);
  assert.equal(buildHash('login'), '#/login');
  assert.equal(buildHash('register'), '#/register');
});

test('router supports optional hash params for detail routes', () => {
  assert.equal(buildHash('restaurant', 'abc123'), '#/restaurant/abc123');
  assert.equal(parseHash('#/restaurant/abc123'), 'restaurant');
  assert.equal(parseHashParam('#/restaurant/abc123'), 'abc123');
  assert.equal(parseHashParam('#/track/ord-9?x=1'), 'ord-9');
  assert.equal(parseHashParam('#/home'), '');
  assert.equal(parseHashParam(''), '');
});

test('plan sub-routes resolve to the plan page with a mode param', () => {
  assert.equal(parseHash('#/plan/ai'), 'plan');
  assert.equal(parseHash('#/plan/manual'), 'plan');
  assert.equal(parseHashParam('#/plan/ai'), 'ai');
  assert.equal(parseHashParam('#/plan/manual'), 'manual');
  assert.equal(buildHash('plan', 'manual'), '#/plan/manual');
});
