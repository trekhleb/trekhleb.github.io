// @vitest-environment jsdom
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import SubscriptionForm from '../../src/components/shared/SubscriptionForm';

/*
  The newsletter form as the site is built with it, read from the page's HTML the way a browser
  reads it. Mailchimp knows the account, the list and the fields by the names here, so they stay as
  they are: https://mailchimp.com/help/host-your-own-signup-forms/. The browser tests send the form
  (tests/e2e/site.spec.ts).
*/
const account = '7714f14ff32085c685da2cfaa';
const list = '53ffa81463';

document.body.innerHTML = renderToStaticMarkup(React.createElement(SubscriptionForm));
const form = document.forms[0];

describe('the newsletter form', () => {
  // The bug this guards against: the address was written with an "&amp;" in the script, as in HTML,
  // and the list went out as "amp;id".
  it('sends to the mailing list, named by the account and the list alone', () => {
    const address = new URL(form.action);
    expect(form.method).toBe('post');
    expect(`${address.origin}${address.pathname}`).toBe('https://dev.us1.list-manage.com/subscribe/post');
    expect([...address.searchParams]).toEqual([['u', account], ['id', list]]);
  });

  it('asks for the name and the email, both required, by the names the list has for them', () => {
    const required = [...form.querySelectorAll<HTMLInputElement>('input[required]')];
    expect(required.map(({ name, type }) => [name, type])).toEqual([['FNAME', 'text'], ['EMAIL', 'email']]);
  });

  it('has the field that catches bots, named after the list, empty and out of people\'s way', () => {
    const trap = form.querySelector<HTMLInputElement>(`input[name="b_${account}_${list}"]`);
    expect(trap?.value).toBe('');
    expect(trap?.tabIndex).toBe(-1);
    expect(trap?.closest('[aria-hidden="true"]')?.classList).toContain('hidden');
  });
});
