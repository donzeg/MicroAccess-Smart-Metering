import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'api.dart';
import 'auth.dart';
import 'session.dart';
import 'usage.dart';

String amount(num? value) {
  if (value == null) return 'Unavailable';
  final parts = value.toStringAsFixed(2).split('.');
  final whole = parts.first.replaceAllMapped(
    RegExp(r'\B(?=(\d{3})+(?!\d))'),
    (_) => ',',
  );
  return '₦$whole.${parts.last}';
}

String time(dynamic value) {
  final date = DateTime.tryParse(value?.toString() ?? '')
      ?.toUtc()
      .add(const Duration(hours: 1));
  if (date == null) return 'Unavailable';
  return '${date.toIso8601String().substring(0, 16).replaceFirst('T', ' ')} WAT';
}

const states = {
  'awaiting_payment': 'Awaiting payment',
  'payment_reported': 'Payment reported',
  'payment_closed': 'Payment closed',
  'payment_review': 'Payment needs review',
  'paid': 'Payment confirmed · Credit pending',
  'posting': 'Payment confirmed · Credit pending',
  'credit_review': 'Credit under review',
  'credited': 'Credit applied',
  'refund_hold': 'Refund under review',
};

class Home extends StatefulWidget {
  const Home(this.session, {super.key});
  final Session session;
  @override
  State<Home> createState() => _HomeState();
}

class _HomeState extends State<Home> {
  Session get session => widget.session;
  List<Json> get meters => (session.account!['meters'] as List).cast<Json>();
  int tab = 0;
  String? conversationId;
  Json? purchaseHelp;
  bool composing = false;
  bool sending = false;
  int unread = 0;
  int page = 1;
  String? meter;
  bool unreadOnly = true;
  String group = 'day';
  UsageRange? reportRange;
  Json? data;
  String? error;
  bool loading = false;
  int requestId = 0;
  final amountInput = TextEditingController();

  @override
  void initState() {
    super.initState();
    tab = session.currentTab;
    meter = session.currentMeter ?? meters.firstOrNull?['digitalNumber'];
    load();
  }

  @override
  void dispose() {
    amountInput.dispose();
    super.dispose();
  }

  Future<void> refreshCount() async {
    try {
      final value = await session.fetch('inbox/unread');
      if (mounted) setState(() => unread = value['unread'] as int);
    } on ApiError {
      // An unread count is optional when the inbox is temporarily unavailable.
    }
  }

  Future<void> load() async {
    session.currentTab = tab;
    session.currentMeter = meter;
    final id = ++requestId;
    final path = switch (tab) {
      0 || 1 => 'meter-overview',
      2 => 'orders?page=$page',
      3 when meter != null =>
        'meters/${Uri.encodeComponent(meter!)}/activity?${reportRange?.query ?? 'group=$group'}',
      5 => 'inbox?view=${unreadOnly ? 'unread' : 'all'}',
      6 => conversationId == null ? 'cases' : 'cases/$conversationId',
      _ => null,
    };
    setState(() {
      loading = path != null;
      error = null;
      data = null;
    });
    refreshCount();
    if (path == null) return;
    try {
      final result = await session.fetch(path);
      if (mounted && id == requestId) {
        setState(() => data = result);
        if (tab == 6 && conversationId != null) refreshCount();
      }
    } on ApiError catch (e) {
      if (mounted && id == requestId) setState(() => error = e.message);
    } finally {
      if (mounted && id == requestId) setState(() => loading = false);
    }
  }

  void navigate(int index) {
    tab = index;
    conversationId = null;
    composing = false;
    purchaseHelp = null;
    if (index != 3) reportRange = null;
    page = 1;
    load();
  }

  Widget card(Widget content) => Card(
    child: Padding(padding: const EdgeInsets.all(18), child: content),
  );

  Widget title(String label) => Padding(
    padding: const EdgeInsets.only(bottom: 16),
    child: Text(
      label,
      style: Theme.of(context).textTheme.headlineSmall
          ?.copyWith(fontWeight: FontWeight.w700),
    ),
  );

  Widget order(Json item) => card(
    Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          amount((item['amountKobo'] as num) / 100),
          style: Theme.of(context).textTheme.titleLarge,
        ),
        Text(states[item['state']] ?? 'Status unavailable'),
        const SizedBox(height: 8),
        Text('Meter ${item['digitalNumber']}'),
        Text(item['reference'] as String),
        Text(time(item['createdAt'])),
        TextButton(
          onPressed: () => openMessages(order: item),
          child: const Text('Get help with this purchase'),
        ),
      ],
    ),
  );

  List<Widget> overview() {
    final list = (data!['meters'] as List).cast<Json>();
    final theme = Theme.of(context);
    return [
      for (final item in meters) ...[
        Builder(
          builder: (context) {
            final number = item['digitalNumber'] as String;
            final summary = list
                .where((entry) => entry['digitalNumber'] == number)
                .firstOrNull;
            final balance = summary?['balance'] as Json?;
            final pending = summary?['openOrder'] as Json?;
            final ending = item['meterEnding'] as String?;
            final label = ending == null ? number : '•••• $ending';
            return card(
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(11),
                        decoration: BoxDecoration(
                          color: theme.colorScheme.primaryContainer,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Icon(
                          Icons.speed,
                          color: theme.colorScheme.onPrimaryContainer,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              item['customerName'] as String,
                              style: theme.textTheme.titleMedium?.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            Text(
                              'Meter $label',
                              style: theme.textTheme.bodyMedium,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  if (item['active'] != true)
                    const Text('Assignment ended')
                  else ...[
                    UsageCard(
                      key: ValueKey(number),
                      session: session,
                      number: number,
                      onReport: (range) {
                        meter = number;
                        group = range.period.group;
                        reportRange = range;
                        navigate(3);
                      },
                    ),
                    const SizedBox(height: 14),
                    EnergyCard(balance: balance),
                    if (summary?['announcements'] is List &&
                        (summary!['announcements'] as List).isNotEmpty) ...[
                      const SizedBox(height: 14),
                      Announcements(
                        posts: (summary['announcements'] as List).cast<Json>(),
                        open: (id) => openMessages(id: id),
                      ),
                    ],
                    if (pending != null) ...[
                      const SizedBox(height: 10),
                      Text(states[pending['state']] ?? 'Purchase pending'),
                      TextButton(
                        onPressed: () {
                          meter = number;
                          navigate(1);
                        },
                        child: const Text('View pending purchase'),
                      ),
                    ],
                  ],
                  if (item['active'] != true)
                    TextButton(
                      onPressed: () {
                        meter = number;
                        navigate(3);
                      },
                      child: const Text('View usage'),
                    ),
                ],
              ),
            );
          },
        ),
      ],
      if (meters.isEmpty) const Text('Your assigned meters will appear here.'),
    ];
  }

  Widget selectMeter(List<Json> choices) {
    final value = choices.any((m) => m['digitalNumber'] == meter)
        ? meter
        : choices.first['digitalNumber'] as String;
    return DropdownButtonFormField<String>(
      key: ValueKey(value),
      initialValue: value,
      isExpanded: true,
      decoration: const InputDecoration(labelText: 'Meter'),
      items: [
        for (final item in choices)
          DropdownMenuItem(
            value: item['digitalNumber'] as String,
            child: Text(
              '${item['digitalNumber']} · ${item['customerName']}',
              overflow: TextOverflow.ellipsis,
            ),
          ),
      ],
      onChanged: (value) {
        meter = value;
        amountInput.clear();
        load();
      },
    );
  }

  List<Widget> purchase() {
    final active = meters.where((m) => m['active'] == true).toList();
    if (active.isEmpty) return [const Text('No active meters are available.')];
    final summaries = (data!['meters'] as List).cast<Json>();
    final number = active.any((m) => m['digitalNumber'] == meter)
        ? meter
        : active.first['digitalNumber'];
    final summary = summaries
        .where((m) => m['digitalNumber'] == number)
        .firstOrNull;
    final pending = summary?['openOrder'] as Json?;
    final tariff = summary?['balance']?['tariff'] as num?;
    final value = double.tryParse(amountInput.text);
    return [
      selectMeter(active),
      const SizedBox(height: 18),
      if (pending != null) ...[
        title('Current purchase'),
        order(pending),
      ] else if (session.account!['purchasesAvailable'] != true)
        const Text('Credit purchases are temporarily unavailable.')
      else ...[
        card(
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Energy price   ${amount(tariff)}/kWh'),
              const SizedBox(height: 16),
              TextField(
                controller: amountInput,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                inputFormatters: [
                  FilteringTextInputFormatter.allow(RegExp(r'[0-9.]')),
                ],
                decoration: const InputDecoration(
                  labelText: 'Amount to spend (₦)',
                ),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                children: [
                  for (final preset in [5000, 7000, 10000])
                    ChoiceChip(
                      label: Text('₦$preset'),
                      selected: value == preset,
                      onSelected: (_) =>
                          setState(() => amountInput.text = '$preset'),
                    ),
                ],
              ),
              const SizedBox(height: 14),
              if (tariff != null && tariff > 0 && value != null && value > 0)
                Text(
                  '${(value / tariff).toStringAsFixed(2)} kWh estimated',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
            ],
          ),
        ),
      ],
      const Text(
        'For this preview, complete purchases and payments in the customer web portal.',
      ),
    ];
  }

  List<Widget> history() {
    final items = (data!['orders'] as List).cast<Json>();
    return [
      if (items.isEmpty) const Text('No purchases yet.'),
      for (final item in items) order(item),
      if (page > 1 || data!['hasMore'] == true)
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            TextButton(
              onPressed: page > 1
                  ? () {
                      page--;
                      load();
                    }
                  : null,
              child: const Text('Previous'),
            ),
            Text('Page $page'),
            TextButton(
              onPressed: data!['hasMore'] == true
                  ? () {
                      page++;
                      load();
                    }
                  : null,
              child: const Text('Next'),
            ),
          ],
        ),
    ];
  }

  List<Widget> reports() {
    if (meters.isEmpty) {
      return [const Text('Choose an assigned meter to see usage.')];
    }
    final rows = (data!['usage'] as List).cast<Json>();
    return [
      selectMeter(meters),
      if (reportRange != null)
        Padding(
          padding: const EdgeInsets.only(top: 12),
          child: Text(
            '${dateLabel(reportRange!.from)} – ${dateLabel(reportRange!.to)}',
          ),
        ),
      const SizedBox(height: 16),
      SegmentedButton<String>(
        segments: const [
          ButtonSegment(value: 'day', label: Text('Daily')),
          ButtonSegment(value: 'week', label: Text('Weekly')),
          ButtonSegment(value: 'month', label: Text('Monthly')),
        ],
        selected: {group},
        onSelectionChanged: (value) {
          group = value.first;
          reportRange = null;
          load();
        },
      ),
      const SizedBox(height: 16),
      if (rows.isEmpty) const Text('No usage readings available.'),
      for (final row in rows)
        card(
          Row(
            children: [
              Expanded(
                child: Text(
                  '${row['period']}${row['partial'] == true ? ' · Partial' : ''}',
                ),
              ),
              Text(row['kwh'] == null ? 'No reading' : '${row['kwh']} kWh'),
            ],
          ),
        ),
    ];
  }

  Future<void> markRead([String? id]) async {
    try {
      await session.fetch(
        'inbox/read',
        body: id == null ? {'all': true} : {'id': id},
      );
      if (mounted) load();
    } on ApiError catch (e) {
      if (mounted) setState(() => error = e.message);
    }
  }

  List<Widget> inbox() {
    final notices = (data!['notices'] as List).cast<Json>();
    return [
      SegmentedButton<bool>(
        segments: const [
          ButtonSegment(value: true, label: Text('Unread')),
          ButtonSegment(value: false, label: Text('All')),
        ],
        selected: {unreadOnly},
        onSelectionChanged: (value) {
          unreadOnly = value.first;
          load();
        },
      ),
      if (notices.any((item) => item['read_at'] == null))
        TextButton(
          onPressed: () => markRead(),
          child: const Text('Mark all as read'),
        ),
      const SizedBox(height: 12),
      if (notices.isEmpty) const Text('No notifications here.'),
      for (final item in notices)
        card(
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                item['title'] as String,
                style: Theme.of(context).textTheme.titleMedium,
              ),
              Text(time(item['created_at'])),
              const SizedBox(height: 6),
              Text(item['message'] as String),
              if (item['href'] is String &&
                  Uri.tryParse(item['href'] as String)
                          ?.queryParameters['tab'] ==
                      'support')
                TextButton(
                  onPressed: () => openMessages(
                    id: Uri.parse(item['href'] as String)
                        .queryParameters['case'],
                  ),
                  child: const Text('Open conversation'),
                ),
              if (item['read_at'] == null)
                TextButton(
                  onPressed: () => markRead(item['id'] as String),
                  child: const Text('Mark as read'),
                ),
            ],
          ),
        ),
    ];
  }

  List<Widget> more() => [
    card(
      Column(
        children: [
          ListTile(
            leading: const Icon(Icons.person_outline),
            title: Text(session.account!['email'] as String),
          ),
          ListTile(
            leading: const Icon(Icons.palette_outlined),
            title: const Text('Appearance'),
            subtitle: Text(switch (session.theme) {
              ThemeMode.system => 'Follow device',
              ThemeMode.dark => 'Dark',
              ThemeMode.light => 'Light',
            }),
            trailing: ThemePicker(session),
          ),
          if (session.biometricAvailable || session.biometrics)
            SwitchListTile(
              secondary: const Icon(Icons.fingerprint),
              title: const Text('Biometric unlock'),
              value: session.biometrics,
              onChanged: session.busy ? null : session.setBiometrics,
            ),
          ListTile(
            leading: const Icon(Icons.pin_outlined),
            title: const Text('Change app PIN'),
            onTap: () => session.showPinChange(true),
          ),
          ListTile(
            leading: const Icon(Icons.lock_outline),
            title: const Text('Lock app'),
            onTap: session.lock,
          ),
          ListTile(
            leading: const Icon(Icons.support_agent),
            title: const Text('Messages'),
            onTap: () => navigate(6),
          ),
          ListTile(
            leading: const Icon(Icons.logout),
            title: const Text('Sign out'),
            onTap: session.signOut,
          ),
        ],
      ),
    ),
    const Center(child: Text('Version 0.1.1 · Preview')),
    const Center(child: Text('CodeNova Innovations Limited')),
  ];

  void openMessages({String? id, Json? order}) {
    tab = 6;
    conversationId = id;
    purchaseHelp = order;
    composing = order != null;
    load();
  }

  Future<void> sendMessage(Json body) async {
    if (sending) return;
    final current = conversationId;
    final request = requestId;
    setState(() => sending = true);
    try {
      final result = await session.fetch(
        current == null ? 'cases' : 'cases/$current',
        body: body,
      );
      if (mounted && request == requestId) {
        openMessages(id: current ?? result['id'] as String);
      }
    } on ApiError catch (e) {
      if (mounted && request == requestId) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.message)));
      }
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  List<Widget> messages() {
    final thread = data!['case'] as Json?;
    final theme = Theme.of(context);
    if (thread == null && !composing) {
      final cases = (data!['cases'] as List).cast<Json>();
      return [
        FilledButton.icon(
          onPressed: meters.isEmpty
              ? null
              : () => setState(() => composing = true),
          icon: const Icon(Icons.edit_outlined),
          label: const Text('New message'),
        ),
        const SizedBox(height: 12),
        for (final item in cases)
          Card(
            child: ListTile(
              title: Text(item['subject'] as String),
              subtitle: Text(
                '${item['digital_number']} · ${caseStatus[item['status']]}\n${time(item['updated_at'])}',
              ),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => openMessages(id: item['id'] as String),
            ),
          ),
        if (cases.isEmpty) const Text('No conversations yet.'),
      ];
    }
    return [
      TextButton.icon(
        onPressed: () => navigate(6),
        icon: const Icon(Icons.arrow_back),
        label: const Text('All conversations'),
      ),
      if (thread != null) ...[
        Text(thread['subject'] as String, style: theme.textTheme.titleLarge),
        Text('${thread['digital_number']} · ${caseStatus[thread['status']]}'),
        const SizedBox(height: 12),
        for (final entry in (data!['messages'] as List).cast<Json>())
          Align(
            alignment: entry['from_staff'] == true
                ? Alignment.centerLeft
                : Alignment.centerRight,
            child: Card(
              color: entry['from_staff'] == true
                  ? null
                  : theme.colorScheme.primaryContainer,
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      entry['from_staff'] == true ? 'MicroAccess' : 'You',
                      style: theme.textTheme.labelLarge,
                    ),
                    Text(entry['message'] as String),
                    if (entry['file_type'] != null)
                      const Text(
                        'Attachment available on the customer website',
                      ),
                    Text(
                      time(entry['created_at']),
                      style: theme.textTheme.bodySmall,
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
      if (thread?['status'] != 'resolved')
        MessageEditor(
          key: ValueKey(conversationId),
          meters: meters,
          order: purchaseHelp,
          replying: thread != null,
          sending: sending,
          send: sendMessage,
        ),
    ];
  }

  List<Widget> content() {
    if (loading) return [const Center(child: CircularProgressIndicator())];
    if (error != null) {
      return [
        Text(error!),
        TextButton(onPressed: load, child: const Text('Retry')),
      ];
    }
    return switch (tab) {
      0 => overview(),
      1 => purchase(),
      2 => history(),
      3 => reports(),
      4 => more(),
      5 => inbox(),
      _ => messages(),
    };
  }

  @override
  Widget build(BuildContext context) {
    const titles = [
      'Your meters',
      'Buy credit',
      'Purchase history',
      'Usage reports',
      'More',
      'Notifications',
      'Messages',
    ];
    final theme = Theme.of(context);
    final width = MediaQuery.sizeOf(context).width;
    final inset = width >= 600 ? 24.0 : 14.0;
    return Scaffold(
      appBar: AppBar(
        leading: tab > 4
            ? BackButton(
                onPressed: () => navigate(
                  tab == 6 && (composing || conversationId != null) ? 6 : 0,
                ),
              )
            : null,
        title: SizedBox(width: 130, height: 44, child: Branding(session)),
        actions: [
          IconButton(
            tooltip: 'Messages',
            onPressed: () => navigate(6),
            icon: const Icon(Icons.forum_outlined),
          ),
          IconButton(
            tooltip: 'Notifications',
            onPressed: () => navigate(5),
            icon: Badge(
              isLabelVisible: unread > 0,
              label: Text(unread > 99 ? '99+' : '$unread'),
              child: const Icon(Icons.notifications_outlined),
            ),
          ),
          ThemePicker(session),
        ],
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: load,
          child: ListView(
            key: ValueKey(tab),
            physics: const AlwaysScrollableScrollPhysics(),
            padding: EdgeInsets.fromLTRB(inset, 20, inset, 16),
            children: [
              Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 760),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      title(titles[tab]),
                      if (session.error != null) Text(session.error!),
                      ...content(),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
      bottomNavigationBar: SafeArea(
        minimum: EdgeInsets.fromLTRB(inset, 0, inset, 12),
        child: Center(
          heightFactor: 1,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 680),
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: theme.colorScheme.surface,
                borderRadius: BorderRadius.circular(26),
                border: Border.all(color: theme.colorScheme.outlineVariant),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: .08),
                    blurRadius: 18,
                    offset: const Offset(0, 5),
                  ),
                ],
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(26),
                child: NavigationBar(
                  height: 72,
                  backgroundColor: Colors.transparent,
                  surfaceTintColor: Colors.transparent,
                  elevation: 0,
                  indicatorColor: theme.colorScheme.primaryContainer,
                  labelBehavior: width < 355
                      ? NavigationDestinationLabelBehavior.onlyShowSelected
                      : NavigationDestinationLabelBehavior.alwaysShow,
                  labelTextStyle: WidgetStateProperty.resolveWith(
                    (states) => theme.textTheme.labelSmall?.copyWith(
                      fontWeight: states.contains(WidgetState.selected)
                          ? FontWeight.w700
                          : FontWeight.w500,
                      color: states.contains(WidgetState.selected)
                          ? theme.colorScheme.primary
                          : theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                  selectedIndex: tab > 4 ? 4 : tab,
                  onDestinationSelected: navigate,
                  destinations: const [
                    NavigationDestination(
                      icon: Icon(Icons.speed),
                      label: 'Meters',
                    ),
                    NavigationDestination(
                      icon: Icon(Icons.bolt_outlined),
                      label: 'Buy credit',
                    ),
                    NavigationDestination(
                      icon: Icon(Icons.history),
                      label: 'History',
                    ),
                    NavigationDestination(
                      icon: Icon(Icons.bar_chart),
                      label: 'Reports',
                    ),
                    NavigationDestination(
                      icon: Icon(Icons.more_horiz),
                      label: 'More',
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

const caseStatus = {
  'open': 'Open',
  'waiting_customer': 'Waiting for your reply',
  'resolved': 'Resolved',
};

class MessageEditor extends StatefulWidget {
  const MessageEditor({
    super.key,
    required this.meters,
    required this.order,
    required this.replying,
    required this.sending,
    required this.send,
  });

  final List<Json> meters;
  final Json? order;
  final bool replying;
  final bool sending;
  final Future<void> Function(Json) send;

  @override
  State<MessageEditor> createState() => _MessageEditorState();
}

class _MessageEditorState extends State<MessageEditor> {
  final form = GlobalKey<FormState>();
  final subject = TextEditingController();
  final message = TextEditingController();
  late String? meter =
      widget.order?['digitalNumber'] ??
      widget.meters.firstOrNull?['digitalNumber'];

  @override
  void dispose() {
    subject.dispose();
    message.dispose();
    super.dispose();
  }

  String? validate(String? text) => (text?.trim().length ?? 0) < 3
      ? 'Enter at least three characters.'
      : null;

  @override
  Widget build(BuildContext context) {
    return Form(
      key: form,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (widget.order != null)
            Text('Purchase ${widget.order!['reference']} · Meter $meter')
          else if (!widget.replying)
            DropdownButtonFormField<String>(
              initialValue: meter,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Meter'),
              items: [
                for (final item in widget.meters)
                  DropdownMenuItem(
                    value: item['digitalNumber'] as String,
                    child: Text(
                      '${item['customerName']} · ${item['digitalNumber']}',
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
              ],
              onChanged: (value) => meter = value,
              validator: (value) => value == null ? 'Select a meter.' : null,
            ),
          if (!widget.replying)
            TextFormField(
              controller: subject,
              maxLength: 120,
              decoration: const InputDecoration(labelText: 'Subject'),
              validator: validate,
            ),
          TextFormField(
            controller: message,
            minLines: 3,
            maxLines: 6,
            maxLength: 2000,
            decoration: InputDecoration(
              labelText: widget.replying ? 'Reply' : 'Message',
            ),
            validator: validate,
          ),
          FilledButton(
            onPressed: widget.sending
                ? null
                : () {
                    if (!form.currentState!.validate()) return;
                    FocusScope.of(context).unfocus();
                    widget.send({
                      if (!widget.replying) 'digitalNumber': meter,
                      if (!widget.replying) 'subject': subject.text.trim(),
                      if (widget.order != null) 'orderId': widget.order!['id'],
                      'message': message.text.trim(),
                    });
                  },
            child: Text(
              widget.sending
                  ? 'Sending…'
                  : widget.replying
                  ? 'Send reply'
                  : 'Send message',
            ),
          ),
        ],
      ),
    );
  }
}

class Announcements extends StatefulWidget {
  const Announcements({super.key, required this.posts, required this.open});

  final List<Json> posts;
  final ValueChanged<String> open;

  @override
  State<Announcements> createState() => _AnnouncementsState();
}

class _AnnouncementsState extends State<Announcements> {
  int index = 0;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    final post = widget.posts[index];
    final conversation = post['caseId'] as String?;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: colors.primaryContainer.withValues(alpha: .32),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: colors.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: colors.primaryContainer,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(
                  Icons.campaign_outlined,
                  color: colors.onPrimaryContainer,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  'Announcements',
                  style: theme.textTheme.titleSmall?.copyWith(
                    fontWeight: FontWeight.w700,
                    color: colors.primary,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            post['title'] as String,
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            post['message'] as String,
            maxLines: conversation == null ? null : 3,
            overflow: conversation == null ? null : TextOverflow.ellipsis,
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(time(post['publishedAt']), style: theme.textTheme.bodySmall),
              if (conversation != null)
                TextButton.icon(
                  onPressed: () => widget.open(conversation),
                  icon: const Icon(Icons.arrow_forward, size: 16),
                  iconAlignment: IconAlignment.end,
                  label: const Text('Read and reply'),
                ),
            ],
          ),
          if (widget.posts.length > 1)
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                IconButton(
                  tooltip: 'Newer announcement',
                  onPressed: index == 0 ? null : () => setState(() => index--),
                  icon: const Icon(Icons.chevron_left),
                ),
                Text('${index + 1} / ${widget.posts.length}'),
                IconButton(
                  tooltip: 'Older announcement',
                  onPressed: index == widget.posts.length - 1
                      ? null
                      : () => setState(() => index++),
                  icon: const Icon(Icons.chevron_right),
                ),
              ],
            ),
        ],
      ),
    );
  }
}

class EnergyCard extends StatelessWidget {
  const EnergyCard({super.key, required this.balance});
  final Json? balance;
  @override
  Widget build(BuildContext context) {
    final energy = balance?['units'] as num?;
    final tariff = balance?['tariff'] as num?;
    final estimate = balance?['unitsSource'] == 'derived_from_monetary_balance';
    final theme = Theme.of(context);
    const light = Color(0xffd9eaff);
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xff0068ff), Color(0xff0058d6), Color(0xff001d46)],
        ),
      ),
      child: DefaultTextStyle.merge(
        style: const TextStyle(color: light),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Available energy',
              style: TextStyle(fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 4),
            Text(
              energy == null
                  ? 'Unavailable'
                  : '${energy.toStringAsFixed(2)} kWh',
              style: theme.textTheme.headlineMedium?.copyWith(
                color: Colors.white,
                fontWeight: FontWeight.bold,
              ),
            ),
            if (energy != null)
              Text(
                estimate
                    ? 'Estimated equivalent of remaining credit'
                    : 'Remaining energy reported by your provider',
              ),
            if (tariff != null) Text('${amount(tariff)} per kWh'),
            const Divider(height: 32, color: Color(0x55ffffff)),
            Align(
              alignment: Alignment.centerRight,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  const Text('Latest balance'),
                  Text(
                    amount(balance?['amount'] as num?),
                    textAlign: TextAlign.right,
                    style: theme.textTheme.titleLarge?.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 6),
                  if (balance != null)
                    Text(
                      '${balance!['sourceAvailable'] == false ? 'Last available' : 'Updated'} · ${time(balance!['retrievedAt'])}',
                      textAlign: TextAlign.right,
                      style: theme.textTheme.bodySmall?.copyWith(color: light),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
