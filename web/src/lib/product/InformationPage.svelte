<script lang="ts">
  import { developer, information, release, type Section } from './identity.js';

  let { section, name, home, customer = false, signedIn = false, supportEmail, supportDesk }: {
    section: Section;
    name: string;
    home: string;
    customer?: boolean;
    signedIn?: boolean;
    supportEmail?: string;
    supportDesk?: boolean;
  } = $props();
  const product = $derived(name + ' Smart Metering');
  const title = $derived(section === 'about' ? 'About ' + product :
    section === 'privacy' ? 'Privacy notice' : section === 'terms' ? 'Terms of use' : 'Support');
  const serviceLink = $derived(signedIn ? '/?tab=support' : '/#help');
</script>

<svelte:head>
  <title>{information[section]} | {product}</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<article>
  <a class="back" href={home}>← {signedIn ? customer ? 'Your meters' : 'Staff workspace' : 'Sign in'}</a>
  <header>
    <p>{section === 'about' ? 'Version ' + release + ' · Preview' : product}</p>
    <h1>{title}</h1>
  </header>

  {#if section === 'about'}
    <p class="lead">{developer.name} develops Smart Metering. This installation is configured for {name} and uses its branding.</p>
    <section>
      <h2>What the app does</h2>
      <p>Customers can check their meter balance and usage, buy electricity credit, download receipts and follow up on purchases. Staff can monitor meters, investigate alerts and reconcile payments with supplier bills.</p>
    </section>
    <section>
      <h2>Software developer</h2>
      <p>{developer.name} is a Nigerian technology company that builds operational software and connected systems.</p>
      <dl>
        <div><dt>Company registration</dt><dd>{developer.registration}</dd></div>
        <div><dt>Website</dt><dd><a href={developer.website}>codenova-in.com</a></dd></div>
        <div><dt>Developer enquiries</dt><dd><a href={'mailto:' + developer.email}>{developer.email}</a></dd></div>
      </dl>
    </section>
    <section>
      <h2>Help with your account</h2>
      <p>For a meter, balance or payment issue, contact the {name} service team. <a href="/support">Get support</a></p>
    </section>
  {:else if section === 'support'}
    <section>
      <h2>Meter and payment enquiries</h2>
      <p>Contact the {name} service team about a meter assignment, a balance or a purchase. Include the meter number and, for a payment, the purchase reference and date.</p>
      {#if customer}
        <p><a href={serviceLink}>{signedIn ? 'Open a support case' : 'Get help signing in'}</a></p>
      {:else if supportDesk}
        <p><a href="/communications">Open Communications</a></p>
      {:else}
        <p>For access to the staff workspace, contact your {name} administrator.</p>
      {/if}
      {#if supportEmail}<p><a href={'mailto:' + supportEmail}>{supportEmail}</a></p>{/if}
    </section>
    <section>
      <h2>Software enquiries</h2>
      <p>For a software issue or an enquiry about using Smart Metering at another site, email <a href={'mailto:' + developer.email}>{developer.email}</a>. For an issue, include the page name, the time it happened and version {release}.</p>
      <p>Keep passwords, verification codes and card details private.</p>
    </section>
  {:else if section === 'privacy'}
    <p class="lead">This notice explains how {product} uses information about customers and staff.</p>
    <section>
      <h2>Information we use</h2>
      <p>The app uses your contact and account details, meter identifiers, site and occupancy records, readings, balances and alerts. It also records purchases, payment references, receipts, support messages and any files you submit.</p>
      <p>For staff, the app records role and site assignments, notification preferences and actions such as approvals or corrections. Sign-in and service logs can include your IP address and the time of a request.</p>
    </section>
    <section>
      <h2>Why we use it</h2>
      <p>We use these details to verify access, link people to their meters, show usage, credit purchases, send receipts and alerts, resolve disputes and reconcile payments. Activity records help authorised staff investigate errors and protect accounts.</p>
      <p>The app uses session cookies to keep you signed in. The staff portal also saves your theme and navigation preferences in your browser.</p>
    </section>
    <section>
      <h2>Who receives information</h2>
      <p>{name} staff use the records they need for their assigned work. {developer.name} develops and supports the software. SteamaCo supplies meter and account information and processes credit requests. When you use Paystack, it handles checkout. Email delivery services receive the address and contents needed to send messages.</p>
    </section>
    <section>
      <h2>Records and your choices</h2>
      <p>Sign out on shared devices. You can change optional alert settings in your account. Closing a session leaves purchase, meter and support records available for follow-up and reconciliation.</p>
      <p>To request a copy of your information, correct a record, ask about retention or request deletion, contact the {name} team through <a href="/support">Support</a>. For a privacy question about the software, email <a href={'mailto:' + developer.email}>{developer.email}</a>.</p>
      <p>You can also raise a concern with the <a href="https://ndpc.gov.ng/">Nigeria Data Protection Commission</a>.</p>
    </section>
  {:else}
    <p class="lead">These terms cover use of the {product} staff and customer portals.</p>
    <section>
      <h2>Account access</h2>
      <p>Use your own account and access only meters, sites and records you are authorised to manage. Keep login details and verification codes private. Contact your administrator or the service team if you suspect unauthorised access.</p>
    </section>
    <section>
      <h2>Readings and balances</h2>
      <p>Check the reading time when reviewing a balance. A delayed meter update can affect what the app displays. Where the app estimates remaining energy from credit, the estimate depends on the tariff shown.</p>
    </section>
    <section>
      <h2>Purchases and refunds</h2>
      <p>Check the meter and amount before paying. Payment confirmation and credit posting can occur at different times. If a purchase is pending, check Purchase history and contact Support before paying again. Keep the purchase and bank references for any review.</p>
      <p>The {name} service team handles payment disputes, refund requests and meter credit corrections. A bank refund and a meter credit reversal are separate steps.</p>
    </section>
    <section>
      <h2>Use of the software</h2>
      <p>{developer.name} develops the Smart Metering software. {name} uses its own branding for this installation. Use the portal for authorised metering activities and protect any records you download. Contact CodeNova for licensing or deployment enquiries.</p>
      <p>For help with an account or questions about these terms, visit <a href="/support">Support</a>. See the <a href="/privacy">Privacy notice</a> for information about personal data.</p>
    </section>
  {/if}
</article>

<style>
  article {
    max-width: 46rem;
    margin: 0 auto;
    padding: clamp(1.3rem, 4vw, 3rem) 1rem 3rem;
    color: var(--text, #183356);
    line-height: 1.65;
    overflow-wrap: anywhere;
  }
  .back { display: inline-block; font-size: var(--type-small); font-weight: 650; }
  header { margin: 1.5rem 0 1.2rem; }
  header p { color: var(--text-muted, var(--muted)); font-size: var(--type-small); font-weight: 600; }
  h1, h2 { color: var(--navy); line-height: 1.25; }
  h1 { font-size: clamp(1.7rem, 4vw, 2.35rem); letter-spacing: -.035em; margin: .3rem 0 0; }
  h2 { font-size: 1.12rem; margin: 0 0 .55rem; }
  p { margin: .65rem 0 0; }
  a { color: var(--blue); text-underline-offset: .2rem; }
  section { margin-top: 1.5rem; padding-top: 1.4rem; border-top: 1px solid var(--line); }
  .lead { font-size: 1.1rem; }
  dl { margin: 1rem 0 0; }
  dl div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .25rem 1.1rem; padding: .6rem 0; }
  dt { color: var(--text-muted, var(--muted)); }
  dd { margin: 0; font-weight: 600; }
</style>
