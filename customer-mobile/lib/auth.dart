import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'session.dart';

class Branding extends StatelessWidget {
  const Branding(this.session, {super.key});
  final Session session;
  @override
  Widget build(BuildContext context) {
    final custom = session.logo;
    if (custom == null && session.name != 'MicroAccess') {
      return Text(session.name, style: Theme.of(context).textTheme.titleLarge);
    }
    return Container(
      padding: const EdgeInsets.all(5),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(10),
      ),
      child: custom == null
          ? Image.asset('assets/microaccess.webp', semanticLabel: session.name)
          : Image.memory(custom, semanticLabel: session.name),
    );
  }
}

class ThemePicker extends StatelessWidget {
  const ThemePicker(this.session, {super.key});
  final Session session;
  @override
  Widget build(BuildContext context) {
    return PopupMenuButton<ThemeMode>(
      tooltip: 'Appearance',
      onSelected: session.setTheme,
      icon: Icon(
        session.theme == ThemeMode.dark
            ? Icons.dark_mode_outlined
            : Icons.brightness_6_outlined,
      ),
      itemBuilder: (context) => [
        for (final entry in const {
          ThemeMode.system: 'Follow device',
          ThemeMode.light: 'Light',
          ThemeMode.dark: 'Dark',
        }.entries)
          CheckedPopupMenuItem(
            value: entry.key,
            checked: session.theme == entry.key,
            child: Text(entry.value),
          ),
      ],
    );
  }
}

class AuthScreen extends StatefulWidget {
  const AuthScreen(this.session, {super.key});
  final Session session;
  @override
  State<AuthScreen> createState() => _AuthState();
}

class _AuthState extends State<AuthScreen> {
  final form = GlobalKey<FormState>();
  final address = TextEditingController();
  final meter = TextEditingController();
  final code = TextEditingController();
  final confirm = TextEditingController();
  final previous = TextEditingController();
  bool register = false;
  bool useBiometrics = false;
  Session get session => widget.session;

  @override
  void initState() {
    super.initState();
    address.text = session.email;
    meter.text = session.meter;
    register = session.meter.isNotEmpty;
  }

  @override
  void dispose() {
    for (final field in [address, meter, code, confirm, previous]) {
      field.dispose();
    }
    super.dispose();
  }

  Future<void> submit() async {
    if (!form.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    switch (session.screen) {
      case Screen.email:
        await session.send(address.text, register ? meter.text : '');
      case Screen.code:
        await session.verify(code.text);
      case Screen.setup:
        await session.setup(code.text, useBiometrics);
      case Screen.changePin:
        await session.changePin(previous.text, code.text);
      case Screen.locked:
        await session.unlockPin(code.text);
      default:
        return;
    }
    if (mounted && session.error != null) {
      code.clear();
      confirm.clear();
    }
  }

  Widget digits(
    String label,
    TextEditingController controller, {
    bool hidden = true,
  }) {
    return TextFormField(
      controller: controller,
      enabled: !session.busy,
      keyboardType: TextInputType.number,
      obscureText: hidden,
      autocorrect: false,
      enableSuggestions: false,
      maxLength: 6,
      inputFormatters: [FilteringTextInputFormatter.digitsOnly],
      decoration: InputDecoration(labelText: label, counterText: ''),
      validator: (value) {
        if (value?.length != 6) return 'Enter all six digits.';
        if (controller == confirm && value != code.text) {
          return 'The PINs do not match.';
        }
        return null;
      },
    );
  }

  Future<void> reset() async {
    final proceed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Reset app PIN?'),
        content: const Text(
          'You’ll need a new email code to sign in again on this phone.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Sign out'),
          ),
        ],
      ),
    );
    if (proceed == true) await session.signOut();
  }

  @override
  Widget build(BuildContext context) {
    final screen = session.screen;
    if (screen == Screen.loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    final (heading, detail, action) = switch (screen) {
      Screen.email => (
        register ? 'Register your meter' : 'Sign in',
        register
            ? 'Enter your issued meter number and the email linked to it.'
            : 'We’ll send a code to your registered email address.',
        'Send verification code',
      ),
      Screen.code => (
        'Check your email',
        'Enter the six-digit code sent to ${session.email}. It expires after 10 minutes.',
        'Verify email',
      ),
      Screen.changePin => (
        'Change app PIN',
        'Enter your current PIN, then choose a new six-digit PIN.',
        'Save new PIN',
      ),
      Screen.setup => (
        'Set your app PIN',
        'Use six digits to unlock MicroAccess on this phone.',
        'Save PIN and continue',
      ),
      _ => (
        'Welcome back',
        'Enter your app PIN to unlock your account.',
        'Unlock',
      ),
    };
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        actions: [ThemePicker(session)],
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(22, 12, 22, 32),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: Form(
                key: form,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Align(
                      alignment: Alignment.centerLeft,
                      child: SizedBox(
                        width: 178,
                        height: 60,
                        child: Branding(session),
                      ),
                    ),
                    const SizedBox(height: 14),
                    Text(
                      'Smart Metering',
                      style: theme.textTheme.titleMedium?.copyWith(
                        color: theme.colorScheme.primary,
                      ),
                    ),
                    const SizedBox(height: 32),
                    Text(
                      heading,
                      style: theme.textTheme.headlineMedium?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(detail, style: theme.textTheme.bodyLarge),
                    const SizedBox(height: 24),
                    if (screen == Screen.email) ...[
                      if (register) ...[
                        TextFormField(
                          controller: meter,
                          enabled: !session.busy,
                          textCapitalization: TextCapitalization.characters,
                          decoration: const InputDecoration(
                            labelText: 'Issued meter number',
                          ),
                          validator: (value) =>
                              value == null || value.trim().length < 4
                              ? 'Enter your issued meter number.'
                              : null,
                        ),
                        const SizedBox(height: 16),
                      ],
                      TextFormField(
                        controller: address,
                        enabled: !session.busy,
                        keyboardType: TextInputType.emailAddress,
                        autofillHints: const [AutofillHints.email],
                        autocorrect: false,
                        decoration: const InputDecoration(
                          labelText: 'Email address',
                          prefixIcon: Icon(Icons.mail_outline),
                        ),
                        validator: (value) =>
                            value == null || !value.contains('@')
                            ? 'Enter a valid email address.'
                            : null,
                      ),
                    ] else ...[
                      if (screen == Screen.changePin) ...[
                        digits('Current PIN', previous),
                        const SizedBox(height: 16),
                      ],
                      digits(
                        screen == Screen.code ? 'Verification code' : 'App PIN',
                        code,
                        hidden: screen != Screen.code,
                      ),
                      if (screen == Screen.setup ||
                          screen == Screen.changePin) ...[
                        const SizedBox(height: 16),
                        digits('Confirm PIN', confirm),
                        if (screen == Screen.setup &&
                            session.biometricAvailable)
                          SwitchListTile(
                            contentPadding: EdgeInsets.zero,
                            title: const Text('Use fingerprint or face unlock'),
                            value: useBiometrics,
                            onChanged: session.busy
                                ? null
                                : (value) =>
                                      setState(() => useBiometrics = value),
                          ),
                      ],
                    ],
                    if (session.error != null) ...[
                      const SizedBox(height: 12),
                      Semantics(
                        liveRegion: true,
                        child: Text(
                          session.error!,
                          style: TextStyle(color: theme.colorScheme.error),
                        ),
                      ),
                    ],
                    const SizedBox(height: 20),
                    FilledButton(
                      onPressed: session.busy ? null : submit,
                      child: Text(session.busy ? 'Please wait…' : action),
                    ),
                    if (screen == Screen.locked && session.biometrics) ...[
                      const SizedBox(height: 12),
                      OutlinedButton.icon(
                        onPressed: session.busy
                            ? null
                            : session.unlockBiometrics,
                        icon: const Icon(Icons.fingerprint),
                        label: const Text('Use biometrics'),
                      ),
                    ],
                    const SizedBox(height: 12),
                    if (screen == Screen.email)
                      TextButton(
                        onPressed: session.busy
                            ? null
                            : () => setState(() => register = !register),
                        child: Text(
                          register
                              ? 'Sign in with email'
                              : 'Register your meter',
                        ),
                      ),
                    if (screen == Screen.code) ...[
                      TextButton(
                        onPressed: session.busy
                            ? null
                            : () => session.send(session.email, session.meter),
                        child: const Text('Resend code'),
                      ),
                      TextButton(
                        onPressed: session.busy ? null : session.changeEmail,
                        child: const Text('Change email'),
                      ),
                    ],
                    if (screen == Screen.locked)
                      TextButton(
                        onPressed: session.busy ? null : reset,
                        child: const Text('Forgot your PIN?'),
                      ),
                    if (screen == Screen.changePin)
                      TextButton(
                        onPressed: session.busy
                            ? null
                            : () => session.showPinChange(false),
                        child: const Text('Cancel'),
                      ),
                    if (screen == Screen.setup)
                      TextButton(
                        onPressed: session.busy ? null : session.signOut,
                        child: const Text('Cancel sign-in'),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
