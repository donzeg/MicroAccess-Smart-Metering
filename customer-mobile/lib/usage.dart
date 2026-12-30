import 'package:flutter/material.dart';

import 'api.dart';
import 'session.dart';

enum UsagePeriod {
  days('7 days', 'day', 7),
  weeks('4 weeks', 'week', 4),
  month('1 month', 'day', 1),
  quarter('3 months', 'month', 3),
  halfYear('6 months', 'month', 6),
  year('12 months', 'month', 12);

  const UsagePeriod(this.label, this.group, this.count);
  final String label;
  final String group;
  final int count;
}

const months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
String dateLabel(DateTime date) =>
    '${date.day} ${months[date.month - 1]} ${date.year}';
String dateKey(DateTime date) => date.toIso8601String().substring(0, 10);

class UsageRange {
  UsageRange(this.period, {DateTime? end, DateTime? now}) {
    final local = (now ?? DateTime.now()).toUtc().add(const Duration(hours: 1));
    today = DateTime.utc(local.year, local.month, local.day);
    to = end ?? today;
    final monday = to.subtract(Duration(days: to.weekday - 1));
    from = switch (period) {
      UsagePeriod.days => to.subtract(const Duration(days: 6)),
      UsagePeriod.weeks => monday.subtract(const Duration(days: 21)),
      _ => DateTime.utc(to.year, to.month - period.count + 1),
    };
    final following = switch (period) {
      UsagePeriod.days => to.add(const Duration(days: 7)),
      UsagePeriod.weeks => monday.add(const Duration(days: 27)),
      _ => DateTime.utc(to.year, to.month + period.count + 1, 0),
    };
    next = to == today
        ? null
        : following.isAfter(today)
        ? today
        : following;
  }
  final UsagePeriod period;
  late final DateTime today, from, to;
  late final DateTime? next;
  DateTime get previous => from.subtract(const Duration(days: 1));
  String get query =>
      'group=${period.group}&from=${dateKey(from)}&to=${dateKey(to)}';
}

class UsageCard extends StatefulWidget {
  const UsageCard({
    super.key,
    required this.session,
    required this.number,
    required this.onReport,
  });
  final Session session;
  final String number;
  final ValueChanged<UsageRange> onReport;

  @override
  State<UsageCard> createState() => _UsageCardState();
}

class _UsageCardState extends State<UsageCard> {
  UsageRange range = UsageRange(UsagePeriod.days);
  late Future<Json> result;
  final scroll = ScrollController();
  String? visibleRange;

  @override
  void dispose() {
    scroll.dispose();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    result = read();
  }

  Future<Json> read() => widget.session.fetch(
    'meters/${Uri.encodeComponent(widget.number)}/activity?${range.query}',
  );

  void change(UsagePeriod period, [DateTime? end]) {
    setState(() {
      range = UsageRange(period, end: end);
      result = read();
    });
  }

  void previous() => change(range.period, range.previous);
  void next() => change(range.period, range.next);

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final theme = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: colors.surfaceContainerLow,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: colors.outlineVariant),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Usage',
                style: theme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
              ),
              DropdownButton<UsagePeriod>(
                value: range.period,
                borderRadius: BorderRadius.circular(14),
                underline: const SizedBox.shrink(),
                style: theme.labelLarge?.copyWith(color: colors.primary),
                items: [
                  for (final period in UsagePeriod.values)
                    DropdownMenuItem(value: period, child: Text(period.label)),
                ],
                onChanged: (period) {
                  if (period != null) change(period);
                },
              ),
            ],
          ),
          Row(
            children: [
              IconButton(
                tooltip: 'Previous period',
                onPressed: previous,
                icon: const Icon(Icons.chevron_left),
              ),
              Expanded(
                child: Text(
                  '${dateLabel(range.from)} – ${dateLabel(range.to)}',
                  textAlign: TextAlign.center,
                  style: theme.bodySmall,
                ),
              ),
              IconButton(
                tooltip: 'Next period',
                onPressed: range.next == null ? null : next,
                icon: const Icon(Icons.chevron_right),
              ),
            ],
          ),
          FutureBuilder<Json>(
            future: result,
            builder: (context, snapshot) {
              if (snapshot.connectionState != ConnectionState.done) {
                return const Padding(
                  padding: EdgeInsets.symmetric(vertical: 20),
                  child: LinearProgressIndicator(),
                );
              }
              if (snapshot.hasError) {
                return Column(
                  children: [
                    Text(
                      snapshot.error is ApiError
                          ? (snapshot.error as ApiError).message
                          : 'Usage unavailable',
                    ),
                    TextButton(
                      onPressed: () => change(range.period, range.to),
                      child: const Text('Retry'),
                    ),
                  ],
                );
              }
              final data = snapshot.requireData;
              final rows = (data['usage'] as List).cast<Json>();
              final readings = rows.where((item) => item['kwh'] != null);
              if (readings.isEmpty) {
                return Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  child: Text(
                    'No usage readings for this period.',
                    style: theme.bodyMedium,
                    textAlign: TextAlign.center,
                  ),
                );
              }
              final total = readings.fold<num>(
                0,
                (sum, item) => sum + (item['kwh'] as num),
              );
              final peak = readings.fold<num>(
                0,
                (peak, item) => peak > item['kwh'] ? peak : item['kwh'] as num,
              );
              return Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${total.toStringAsFixed(2)} kWh',
                    style: theme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  Text('Recorded usage', style: theme.bodySmall),
                  const SizedBox(height: 12),
                  LayoutBuilder(
                    builder: (context, box) {
                      final width = (box.maxWidth / rows.length).clamp(
                        43.0,
                        110.0,
                      );
                      if (visibleRange != range.query) {
                        visibleRange = range.query;
                        final last = rows.lastIndexWhere(
                          (row) => row['kwh'] != null,
                        );
                        WidgetsBinding.instance.addPostFrameCallback((_) {
                          if (!mounted || !scroll.hasClients) return;
                          final offset = (last + 1) * width - box.maxWidth;
                          scroll.jumpTo(
                            offset.clamp(0.0, scroll.position.maxScrollExtent),
                          );
                        });
                      }
                      return SingleChildScrollView(
                        controller: scroll,
                        key: ValueKey(range.query),
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          children: [
                            for (final row in rows)
                              SizedBox(
                                width: width,
                                child: UsageBar(row: row, peak: peak),
                              ),
                          ],
                        ),
                      );
                    },
                  ),
                  if (rows.any(
                    (row) => row['partial'] == true || row['kwh'] == null,
                  ))
                    Padding(
                      padding: const EdgeInsets.only(top: 10),
                      child: Text(
                        'Some readings are missing. The total covers recorded usage only.',
                        style: theme.bodySmall,
                      ),
                    ),
                ],
              );
            },
          ),
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              onPressed: () => widget.onReport(range),
              icon: const Icon(Icons.bar_chart_outlined, size: 18),
              label: const Text('View usage'),
            ),
          ),
        ],
      ),
    );
  }
}

class UsageBar extends StatelessWidget {
  const UsageBar({super.key, required this.row, required this.peak});
  final Json row;
  final num peak;
  @override
  Widget build(BuildContext context) {
    final value = row['kwh'] as num?;
    final period = row['period'] as String;
    final date = DateTime.parse(period.length == 7 ? '$period-01' : period);
    final month = months[date.month - 1];
    final label = period.length == 7 ? month : '${date.day} $month';
    final detail = value == null
        ? 'No reading'
        : '$value kWh${row['partial'] == true ? ' · Partial' : ''}';
    final colors = Theme.of(context).colorScheme;
    return Tooltip(
      message: '$label · $detail',
      triggerMode: TooltipTriggerMode.tap,
      child: Column(
        children: [
          Container(
            height: 78,
            alignment: Alignment.bottomCenter,
            decoration: BoxDecoration(
              border: Border(bottom: BorderSide(color: colors.outlineVariant)),
            ),
            child: value == null || value == 0
                ? Text(value == null ? '—' : '0')
                : Container(
                    width: 20,
                    height: (value / peak * 76).clamp(3.0, 76.0),
                    decoration: BoxDecoration(
                      color: row['partial'] == true
                          ? colors.primary.withValues(alpha: .6)
                          : colors.primary,
                      borderRadius: const BorderRadius.vertical(
                        top: Radius.circular(5),
                      ),
                    ),
                  ),
          ),
          const SizedBox(height: 5),
          Text(
            label,
            maxLines: 1,
            style: Theme.of(context).textTheme.labelSmall,
          ),
        ],
      ),
    );
  }
}
