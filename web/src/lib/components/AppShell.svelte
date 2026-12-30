<script lang="ts">
	import {
		AlertTriangle, BarChart3, Banknote, Bell, Building2, ChevronDown, CircleDollarSign,
		CircleUserRound, Gauge, History, LayoutDashboard, Landmark, LoaderCircle, LogOut, Mail,
		Menu, Moon, PanelLeftClose, PanelLeftOpen, Radar, ReceiptText, ShieldCheck, Sun,
		SunMedium, Users, X
	} from '@lucide/svelte';
	import { navigating, page } from '$app/state';
	import { onMount, type Snippet } from 'svelte';
	import { purchaseAccess, roleLabels } from '#lib/administration.js';
	import NotificationBell from './NotificationBell.svelte';
	import ProductFooter from '../product/ProductFooter.svelte';

	type NavKey = 'information' | 'profile' | 'executive' | 'dashboard' | 'intelligence' | 'energy' | 'revenue' | 'aedc' | 'financial' | 'floors' | 'meters' | 'customers' | 'communications' | 'prepaid' | 'exceptions' | 'alerts' | 'reports' | 'administration';
	let { active, children, portalOnly = false, allowAdministration = !portalOnly, allowPurchases = true,
		allowExecutive = !portalOnly, allowReports = !portalOnly, allowRevenue = !portalOnly }: { active: NavKey; children: Snippet; portalOnly?: boolean;
		allowAdministration?: boolean; allowPurchases?: boolean; allowExecutive?: boolean; allowReports?: boolean; allowRevenue?: boolean } = $props();
	const user = $derived(page.data.shellUser);
	const access = $derived(user?.access);
	const full = $derived(access ? access.owner && access.sites === null : !portalOnly);
	const executive = $derived(access?.executive ?? allowExecutive);
	const purchases = $derived(access ? purchaseAccess(access) : allowPurchases);
	const revenue = $derived(access?.revenueReports ?? allowRevenue);
	const administration = $derived(access?.administrators ?? allowAdministration);
	const reports = $derived(access ? access.executive : allowReports);
	const homeHref = $derived(full ? '/' : executive ? '/executive' : purchases ? '/prepaid-purchases' : revenue ? '/revenue-costs' : administration ? '/administration' : '/profile');
	const role = $derived(access?.roles.map(key=>roleLabels[key]).join(', ') ?? '');
	const initials = $derived(user?.name.split(/[.\s_-]+/).filter(Boolean).slice(0,2).map(part=>part.charAt(0)).join('').toUpperCase());
	let collapsed = $state(false);
	let mobileNavOpen = $state(false);
	let theme = $state<'light' | 'dark'>('light');
	let account = $state<HTMLDetailsElement>();
	let menuToggle = $state<HTMLButtonElement>();

	onMount(() => {
		collapsed = localStorage.getItem('msm_sidebar_collapsed') === 'true';
		const savedTheme = document.cookie.match(/(?:^|; )msm_theme=(light|dark)/)?.[1] ?? localStorage.getItem('msm_theme');
		theme = savedTheme === 'dark' || savedTheme === 'light'
			? savedTheme : window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
		document.documentElement.dataset.theme = theme;
		const observer = new MutationObserver(() => {
			theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
		});
		observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
		return () => observer.disconnect();
	});

	function toggleSidebar() {
		collapsed = !collapsed;
		localStorage.setItem('msm_sidebar_collapsed', String(collapsed));
	}
	function toggleTheme() {
		theme = theme === 'dark' ? 'light' : 'dark';
		document.documentElement.dataset.theme = theme;
		localStorage.setItem('msm_theme', theme);
		document.cookie = 'msm_theme='+theme+'; Path=/; SameSite=Strict';
	}
	function closeAccount() {
		if (account) account.open = false;
	}
	function closeNavigation() {
		mobileNavOpen = false;
		menuToggle?.focus();
	}
	function dismiss(event: KeyboardEvent) {
		if (event.key !== 'Escape') return;
		if (account?.open) {
			closeAccount();
			account.querySelector('summary')?.focus();
		} else if (mobileNavOpen) closeNavigation();
	}

	const groups = $derived([
		{ label:'Overview', links:[
			{ key:'executive', href:'/executive', label:'Executive overview', icon:Landmark, visible:executive },
			{ key:'dashboard', href:'/', label:'Operations command centre', icon:LayoutDashboard, visible:full }
		]},
		{ label:'Operations', links:[
			{ key:'energy', href:'/energy-mix', label:'Energy mix', icon:SunMedium, visible:full },
			{ key:'meters', href:'/meters', label:'Meter operations', icon:Gauge, visible:full },
			{ key:'floors', href:'/floors', label:'Floor operations', icon:Building2, visible:full },
			{ key:'customers', href:'/customers', label:'Customer accounts', icon:Users, visible:full },
			{ key:'communications', href:'/communications', label:'Communications', icon:Mail,
        visible:full || Boolean(access?.support || access?.buildings || access?.executive) },
			{ key:'intelligence', href:'/provider-intelligence', label:'Provider intelligence', icon:Radar, visible:full },
			{ key:'exceptions', href:'/exceptions', label:'Exceptions', icon:AlertTriangle, visible:full }
		]},
		{ label:'Finance', links:[
			{ key:'revenue', href:'/revenue-costs', label:'Revenue & cost', icon:CircleDollarSign, visible:revenue },
			{ key:'financial', href:'/financial-reconciliation', label:'Financial reconciliation', icon:Landmark, visible:full || Boolean(access?.finance && access.sites===null) },
			{ key:'aedc', href:'/aedc-bills', label:'AEDC bills', icon:ReceiptText, visible:full },
			{ key:'prepaid', href:'/prepaid-purchases', label:'Prepaid purchases', icon:Banknote, visible:purchases }
		]},
		{ label:'', links:[
			{ key:'reports', href:'/reports', label:'Reports & analytics', icon:BarChart3, visible:reports },
			{ key:'administration', href:'/administration', label:'Administration', icon:ShieldCheck, visible:administration }
		]}
	]);
</script>

<svelte:window onkeydown={dismiss} onpointerdown={(event)=>{ if (!account?.contains(event.target as Node)) closeAccount(); }} />
<div class="app-shell" class:collapsed>
	<header class="topbar">
		<button class="mobile-toggle icon" bind:this={menuToggle} type="button" aria-label="Open navigation"
			aria-controls="primary-sidebar" aria-expanded={mobileNavOpen} onclick={()=> mobileNavOpen=true}><Menu size={21}/></button>
		<a class="brand" href={homeHref} aria-label={page.data.branding.name + ' Smart Metering home'}>
			{#if page.data.branding.customLogo}
				<img src="/brand/current" alt={page.data.branding.name} width="744" height="249"/>
			{:else if page.data.branding.name === 'MicroAccess'}
				<img src="/brand/microaccess-login-logo.webp" alt={page.data.branding.name} width="744" height="249"/>
			{:else}
				<strong>{page.data.branding.name}</strong>
			{/if}
		</a>
		<div class="site"><Building2 size={17}/><span>{user?.site ?? 'Smart Metering'}</span></div>
		<div class="tools">
			{#if full}
				<NotificationBell/>
			{:else if purchases}
				<a class="icon" href="/prepaid-purchases?view=alerts" aria-label="Active alerts"><Bell size={19}/></a>
			{/if}
			<details class="account" bind:this={account}>
				<summary aria-label="Account menu">
					<span class="avatar">{#if initials}{initials}{:else}<CircleUserRound size={21}/>{/if}</span>
					<span class="identity"><strong>{user?.name ?? 'My Profile'}</strong><small>{role}</small></span>
					<ChevronDown size={16}/>
				</summary>
				<div class="account-menu">
					<div class="account-details"><strong>{user?.name ?? 'My Profile'}</strong><small>{role}</small><small>{user?.site}</small></div>
					<a href="/profile" aria-current={active==='profile' && !page.url.searchParams.get('tab') ? 'page' : undefined} onclick={closeAccount}><CircleUserRound size={17}/>My Profile</a>
					{#if full || purchases}<a href={full ? '/alerts' : '/prepaid-purchases?view=alerts'} onclick={closeAccount}><Bell size={17}/>Alerts &amp; notifications</a>{/if}
					<a href="/profile?tab=subscriptions" onclick={closeAccount}><Mail size={17}/>Subscriptions</a>
					<a href="/profile?tab=history" onclick={closeAccount}><History size={17}/>Delivery history</a>
					<button type="button" onclick={toggleTheme}>
						{#if theme==='dark'}<Sun size={17}/>Light mode{:else}<Moon size={17}/>Dark mode{/if}
					</button>
					<form method="POST" action="/logout"><button type="submit"><LogOut size={17}/>Sign out</button></form>
				</div>
			</details>
		</div>
	</header>
	<aside id="primary-sidebar" class="sidebar" class:mobile-open={mobileNavOpen}>
		<button class="mobile-close icon" type="button" aria-label="Close navigation" onclick={closeNavigation}><X size={20}/></button>
		<nav aria-label="Primary navigation">
			{#each groups as group}
				{#if group.links.some(link=>link.visible)}
					<div class="group">
						{#if group.label}<p>{group.label}</p>{/if}
						{#each group.links.filter(link=>link.visible) as link (link.key)}
							<a class:active={active === link.key} class:pending={navigating.to?.url.pathname === link.href}
								href={link.href} aria-current={active === link.key ? 'page' : undefined}
								aria-busy={navigating.to?.url.pathname === link.href ? 'true' : undefined}
								title={collapsed ? link.label : undefined} onclick={()=> mobileNavOpen=false}>
								<link.icon size={17}/><span>{link.label}</span>
								{#if navigating.to?.url.pathname === link.href}<LoaderCircle class="pending-indicator" size={14}/>{/if}
							</a>
						{/each}
					</div>
				{/if}
			{/each}
		</nav>
		<button class="collapse-control" type="button" onclick={toggleSidebar} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}>
			{#if collapsed}<PanelLeftOpen size={18}/>{:else}<PanelLeftClose size={18}/><span>Collapse navigation</span>{/if}
		</button>
	</aside>
	{#if mobileNavOpen}<button class="mobile-backdrop" type="button" onclick={closeNavigation} aria-label="Close navigation"></button>{/if}
	<div class="workspace">
		<main>{@render children()}</main>
		<ProductFooter />
	</div>
</div>

<style>
	.app-shell { --bar-height:4.5rem; display:grid; grid-template-columns:16.5rem minmax(0,1fr); grid-template-rows:auto 1fr; min-height:100dvh; }
	.app-shell.collapsed { grid-template-columns:4.5rem minmax(0,1fr); }
	.topbar { grid-column:1/-1; position:sticky; top:0; z-index:80; display:flex; align-items:center; gap:1rem; padding:0 1.5rem; height:var(--bar-height); box-sizing:border-box; border-bottom:1px solid var(--line); background:var(--surface); }
	.brand { display:flex; align-items:center; width:13.75rem; flex-shrink:0; }
	.brand strong { color:var(--navy); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
	.brand img { width:9.6rem; height:auto; max-height:3.35rem; object-fit:contain; display:block; border-radius:.35rem; }
	.site,.tools,.account summary,.account-menu a,.account-menu button,.icon,.collapse-control { display:flex; align-items:center; gap:.65rem; }
	.site { color:var(--text-muted); font-weight:600; min-width:0; }
	.site span,.identity strong,.identity small { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; display:block; }
	.tools { margin-left:auto; gap:1rem; }
	.account { position:relative; padding-left:1rem; border-left:1px solid var(--line); }
	.account summary { cursor:pointer; list-style:none; color:var(--text); }
	.account summary::-webkit-details-marker { display:none; }
	.avatar { display:grid; place-items:center; width:2.5rem; height:2.5rem; border-radius:50%; color:var(--blue); background:var(--pale-blue); font-size:var(--type-small); font-weight:750; }
	.identity { max-width:12rem; font-size:var(--type-small); }
	.account small { color:var(--text-muted); font-size:var(--type-meta); }
	.account-menu { position:absolute; top:calc(100% + .8rem); right:0; width:min(18rem,calc(100vw - 1.5rem)); box-sizing:border-box; padding:.55rem; border:1px solid var(--line); border-radius:.9rem; background:var(--surface); box-shadow:var(--shadow-lg); }
	.account-menu a,.account-menu button { width:100%; box-sizing:border-box; border:0; padding:.7rem .65rem; background:transparent; color:var(--text); text-decoration:none; font-size:var(--type-small); font-weight:600; border-radius:.5rem; cursor:pointer; }
	.account-menu a:hover,.account-menu button:hover,.account-menu a[aria-current] { background:var(--surface-soft); color:var(--blue); }
	.account-menu form { border-top:1px solid var(--line); margin-top:.35rem; padding-top:.35rem; }
	.account-details { display:none; padding:.5rem; overflow-wrap:anywhere; }
	.icon { justify-content:center; width:2.75rem; height:2.75rem; border:1px solid var(--line); border-radius:.75rem; background:var(--surface); color:var(--blue); cursor:pointer; }
	.mobile-toggle,.mobile-close,.mobile-backdrop { display:none; }
	.sidebar { position:sticky; top:var(--bar-height); height:calc(100dvh - var(--bar-height)); box-sizing:border-box; display:flex; flex-direction:column; padding:1.1rem .8rem .7rem; background:var(--nav-surface); overflow-y:auto; scrollbar-width:thin; }
	.group { margin-bottom:1rem; }
	.group:last-child { padding-top:.65rem; border-top:1px solid rgba(189,216,233,.17); }
	nav p { margin:0 .7rem .3rem; color:var(--mist); font-size:.78rem; font-weight:700; letter-spacing:.08em; text-transform:uppercase; }
	nav a,.collapse-control { display:flex; align-items:center; gap:.65rem; padding:.58rem .7rem; margin:.12rem 0; border-radius:.6rem; color:var(--nav-text); text-decoration:none; font-weight:600; font-size:var(--type-small); line-height:1.35; }
	nav a > :global(svg),.collapse-control > :global(svg) { flex-shrink:0; }
	nav a:hover,.collapse-control:hover { background:color-mix(in srgb,var(--blue-accent) 20%,var(--nav-surface)); color:white; }
	nav a.active { background:color-mix(in srgb,var(--blue-accent) 39%,var(--nav-surface)); color:white; box-shadow:inset 3px 0 0 var(--blue-accent); }
	nav a.pending { color:white; pointer-events:none; }
	:global(.pending-indicator) { margin-left:auto; animation:nav-spin .7s linear infinite; }
	@keyframes nav-spin { to { transform:rotate(360deg); } }
	.collapse-control { border:0; background:none; cursor:pointer; margin-top:auto; }
	.collapsed nav p,.collapsed nav a span,.collapsed :global(.pending-indicator) { display:none; }
	.collapsed nav a,.collapsed .collapse-control { justify-content:center; padding-inline:.35rem; }
	.workspace { min-width:0; display:flex; flex-direction:column; }
	main { flex:1; min-width:0; padding:0 clamp(1rem,2.5vw,2rem) 2rem; overflow-x:clip; }
	@media (max-width:1050px) {
		.app-shell,.app-shell.collapsed { grid-template-columns:minmax(0,1fr); }
		.topbar { padding:0 1rem; gap:.7rem; }
		.brand { width:auto; }
		.mobile-toggle,.mobile-close { display:flex; flex-shrink:0; }
		.mobile-close { align-self:flex-end; margin-bottom:.6rem; }
		.sidebar { position:fixed; z-index:100; top:0; left:0; width:min(20rem,86vw); height:100dvh; visibility:hidden; transform:translateX(-105%); transition:transform .2s ease; box-shadow:var(--shadow-lg); }
		.sidebar.mobile-open { transform:translateX(0); visibility:visible; }
		.mobile-backdrop { position:fixed; z-index:90; inset:0; display:block; width:100%; height:100%; padding:0; border:0; background:rgba(0,20,38,.56); cursor:pointer; }
		.collapse-control { display:none; }
		.collapsed nav p,.collapsed nav a span { display:block; }
		nav a,.collapsed nav a { justify-content:flex-start; padding-inline:.8rem; min-height:2.75rem; box-sizing:border-box; }
	}
	@media (max-width:700px) {
		.app-shell { --bar-height:4rem; }
		.topbar { padding:0 .75rem; gap:.5rem; }
		.brand strong { color:var(--navy); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
	.brand img { width:clamp(6rem,28vw,8.5rem); }
		.site,.identity { display:none; }
		.tools { gap:.5rem; }
		.account { padding-left:.5rem; }
		.account-details,.account-details small { display:block; }
		main { padding-inline:.75rem; }
	}
	@media print {
		.app-shell,.app-shell.collapsed { display:block; }
		.topbar,.sidebar,.mobile-backdrop { display:none; }
		main { padding:0; }
	}
</style>
