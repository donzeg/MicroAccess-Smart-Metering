<script lang="ts">
  import { ArrowRight, CircleHelp, Mail } from '@lucide/svelte';

  let { registration, emailEnabled, supportEmail, returnTo, form }: {
    registration: boolean;
    emailEnabled: boolean;
    supportEmail?: string;
    returnTo: string;
    form: { email?: string; digitalNumber?: string; codeSent?: boolean; returnTo?: string; message?: string | null } | null;
  } = $props();

  let destination = $derived(form?.returnTo ?? returnTo);
  let emailAction = $derived(registration ? '?/requestCode&register=1' : '?/requestCode');
  function accessUrl(register: boolean) {
    const query = new URLSearchParams();
    if (register) query.set('register', '1');
    else query.set('sign-in', '1');
    if (destination) query.set('next', destination);
    return '/?' + query + '#sign-in';
  }
</script>

<div class="welcome-grid">
  <section class="intro" aria-labelledby="welcome-title">
    <h1 id="welcome-title">Top up your electricity meter</h1>
    <p>Pay by bank transfer, track your top-up and download your receipt when the credit reaches your meter.</p>
    <ol>
      <li>Choose your meter and top-up amount.</li>
      <li>Follow the bank transfer instructions.</li>
      <li>Track your payment and meter credit.</li>
    </ol>
  </section>

  <section class="auth" id="sign-in" aria-labelledby="sign-in-title">
    <div class="icon"><Mail size={21} aria-hidden="true" /></div>
    {#if form?.codeSent}
      <h2 id="sign-in-title">Check your email</h2>
      <p>If your details match our records, we sent a code to <strong>{form.email}</strong>. It expires after 10 minutes.</p>
    {:else}
      <h2 id="sign-in-title">{registration ? 'Register your meter' : 'Continue with email'}</h2>
      <p>{registration ? 'Use the meter number and email address supplied for your account.' : 'We’ll send a verification code to the email linked to your meter.'}</p>
    {/if}
    {#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
    {#if !emailEnabled}<p class="error" role="status">Email verification is temporarily unavailable.</p>{/if}

    {#if form?.codeSent}
      <form method="POST" action={registration ? '?/verify&register=1' : '?/verify'} class="fields">
        <input type="hidden" name="returnTo" value={destination} />
        <input type="hidden" name="email" value={form.email} />
        <input type="hidden" name="digitalNumber" value={form.digitalNumber} />
        <label for="code">Verification code</label>
        <input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern={'[0-9]{6}'} maxlength="6" required />
        <button class="primary" type="submit">Verify email <ArrowRight size={18} aria-hidden="true" /></button>
      </form>
      <div class="recovery">
        <form method="POST" action={emailAction}>
          <input type="hidden" name="returnTo" value={destination} />
          <input type="hidden" name="email" value={form.email} />
          <input type="hidden" name="digitalNumber" value={form.digitalNumber} />
          <input type="hidden" name="resend" value="1" />
          <button class="text-action" type="submit" disabled={!emailEnabled}>Resend code</button>
        </form>
        <a href={accessUrl(registration)}>Change email</a>
        <a href="#help">Help signing in</a>
      </div>
    {:else}
      <form method="POST" action={emailAction} class="fields">
        <input type="hidden" name="returnTo" value={destination} />
        {#if registration}
          <label for="digital-number">MicroAccess-issued meter number</label>
          <input id="digital-number" name="digitalNumber" maxlength="32" placeholder="Enter the full number" value={form?.digitalNumber ?? ''} required />
        {/if}
        <label for="email">Registered email address</label>
        <input id="email" type="email" autocomplete="email" name="email" value={form?.email ?? ''} maxlength="254" placeholder="you@example.com" required />
        <button class="primary" type="submit" disabled={!emailEnabled}>Send verification code <ArrowRight size={18} aria-hidden="true" /></button>
      </form>
      <div class="alternate">
        <span>{registration ? 'Already registered?' : 'First time topping up?'}</span>
        <a href={accessUrl(!registration)}>{registration ? 'Sign in with email' : 'Register your meter'}</a>
      </div>
    {/if}
  </section>

  <section class="help" id="help" aria-labelledby="help-title">
    <div class="help-title"><CircleHelp size={21} aria-hidden="true" /><h2 id="help-title">Get help</h2></div>
    <details>
      <summary>I can’t find my meter number or registered email</summary>
      <p>Contact the building or site office that assigned your meter for your MicroAccess-issued number and the email on file.</p>
    </details>
    <details>
      <summary>My verification code hasn’t arrived</summary>
      <p>Check your spam folder, confirm your email address and select <strong>Resend code</strong>. Use the latest code you receive.</p>
    </details>
    <details>
      <summary>I’ve paid and my credit is pending</summary>
      <p>Sign in and open <strong>Purchase history</strong>. Select the existing purchase to check its status or ask for help. Keep your bank transfer reference handy.</p>
    </details>
    {#if supportEmail}<a href={'mailto:' + supportEmail}>Email customer support</a>{/if}
  </section>
</div>

<style>
  .welcome-grid { display: grid; grid-template-columns: minmax(0, 1.14fr) minmax(0, 1fr); align-items: stretch; gap: 1.25rem; }
  .intro, .auth, .help { min-width: 0; border-radius: 1.15rem; padding: clamp(1.2rem, 4vw, 2.5rem); }
  .intro { display: grid; align-content: center; gap: 1rem; color: #fff; background: linear-gradient(140deg, var(--navy), #0b4088); }
  h1, h2, p, ol { margin: 0; }
  h1 { font-size: clamp(2.25rem, 5.3vw, 4.45rem); line-height: 1.06; letter-spacing: -.065em; max-width: 11ch; }
  .intro p { max-width: 37ch; color: #dfebff; font-size: 1.07rem; line-height: 1.55; }
  ol { display: grid; gap: .48rem; padding-inline-start: 1.3rem; color: #f1f6ff; }
  .auth, .help { background: #fff; border: 1px solid var(--line); display: grid; align-content: start; gap: .85rem; }
  h2 { color: var(--navy); font-size: 1.35rem; }
  p, .alternate span { color: var(--muted); line-height: 1.5; overflow-wrap: anywhere; }
  .icon { display: grid; place-items: center; width: 2.65rem; height: 2.65rem; color: var(--blue); background: #e6f0ff; border-radius: .65rem; }
  .fields { display: grid; gap: .55rem; }
  label { color: var(--navy); font-weight: 650; }
  input:not([type=hidden]) { min-width: 0; min-height: 2.85rem; padding: .65rem .8rem; border: 1px solid #a9bfd9; border-radius: .6rem; background: var(--soft); color: var(--navy); }
  button { min-height: 2.75rem; cursor: pointer; }
  button:disabled { opacity: .6; cursor: default; }
  .primary { display: flex; align-items: center; justify-content: center; gap: .55rem; margin-top: .25rem; background: var(--action); color: white; border: 1px solid var(--action); border-radius: .6rem; font-weight: 700; padding: .55rem; }
  .text-action { background: transparent; color: var(--blue); text-decoration: underline; padding: 0; border: 0; }
  .recovery, .alternate, .help-title { display: flex; flex-wrap: wrap; align-items: center; gap: .4rem .75rem; }
  .alternate { border-top: 1px solid var(--line); padding-top: .8rem; }
  .alternate a, summary { font-weight: 650; }
  .error { color: #912637; background: #fdf0f1; padding: .65rem; border-radius: .5rem; }
  .help { grid-column: 1 / -1; }
  .help-title { color: var(--blue); }
  details { border-top: 1px solid var(--line); padding-top: .72rem; }
  summary { color: var(--navy); cursor: pointer; }
  details p { margin-top: .55rem; }
  @media (max-width: 720px) {
    .welcome-grid { grid-template-columns: minmax(0, 1fr); gap: .8rem; }
    .intro { gap: .65rem; }
    h1 { max-width: 17ch; }
    .intro ol { display: none; }
  }
</style>
