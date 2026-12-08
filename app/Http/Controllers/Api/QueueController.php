<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Counter;
use App\Models\QueueSetting;
use App\Models\QueueTicket;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class QueueController extends Controller
{
    public function publicState(): JsonResponse
    {
        return response()->json($this->buildPublicState());
    }

    public function buildPublicState(): array
    {
        return $this->buildStatePayload(null);
    }

    public function state(Request $request): JsonResponse
    {
        return response()->json($this->buildStatePayload($request->user()));
    }

    public function showCounterByToken(Request $request, string $token): JsonResponse
    {
        $user = $request->user();
        $counter = Counter::findByToken($token);

        if (! $counter) {
            return response()->json([
                'message' => 'Tautan token konter tidak valid atau sudah diacak ulang.',
                'code' => 'INVALID_COUNTER_TOKEN',
            ], 404);
        }

        if (! $user || ! $user->canOperateCounter($counter)) {
            return response()->json([
                'message' => 'Anda tidak memiliki izin untuk mengakses konter ini.',
                'code' => 'COUNTER_FORBIDDEN',
            ], 403);
        }

        $setting = QueueSetting::current();
        $activeCounters = max(1, min(10, (int) $setting->active_counters));

        return response()->json([
            'counter' => [
                'id' => $counter->id,
                'number' => $counter->number,
                'name' => $setting->counterName($counter->number),
                'access_token' => $counter->access_token,
                'is_active' => $counter->number <= $activeCounters,
            ],
            'state' => $this->buildStatePayload($user),
        ]);
    }

    public function issuePublic(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'notes' => ['nullable', 'string', 'max:120'],
        ]);

        return $this->createTickets(1, $validated['notes'] ?? null, null);
    }

    public function issue(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'count' => ['nullable', 'integer', 'min:1', 'max:20'],
            'notes' => ['nullable', 'string', 'max:120'],
        ]);

        $count = (int) ($validated['count'] ?? 1);

        return $this->createTickets($count, $validated['notes'] ?? null, $request->user());
    }

    public function callNextByToken(Request $request, string $token): JsonResponse
    {
        $resolved = $this->resolveAuthorizedActiveCounter($request->user(), $token);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }

        $autoIssue = (bool) $request->boolean('auto_issue', false);

        return $this->dispatchNextToCounter($resolved, $autoIssue, $request->user());
    }

    public function callTicketByToken(Request $request, string $token, QueueTicket $ticket): JsonResponse
    {
        $resolved = $this->resolveAuthorizedActiveCounter($request->user(), $token);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }

        $counterNumber = $resolved->number;

        $updatedTicket = DB::transaction(function () use ($ticket, $counterNumber): QueueTicket {
            $setting = QueueSetting::query()->lockForUpdate()->first() ?? QueueSetting::current();

            QueueTicket::query()
                ->where('counter_number', $counterNumber)
                ->where('status', QueueTicket::STATUS_CALLING)
                ->where('id', '!=', $ticket->id)
                ->update([
                    'status' => QueueTicket::STATUS_SERVED,
                    'served_at' => now(),
                ]);

            $ticket->refresh();
            $ticket->update([
                'counter_number' => $counterNumber,
                'status' => QueueTicket::STATUS_CALLING,
                'call_count' => $ticket->call_count + 1,
                'called_at' => now(),
                'last_recalled_at' => null,
                'served_at' => null,
            ]);

            $setting->update([
                'last_rotated_counter' => $counterNumber,
                'last_call_event_id' => ((int) $setting->last_call_event_id) + 1,
                'last_called_ticket_id' => $ticket->id,
            ]);

            return $ticket->fresh();
        });

        $setting = QueueSetting::current();

        return response()->json([
            'message' => "Memanggil {$updatedTicket->ticket_code} ke {$setting->counterName($counterNumber)}.",
            'ticket' => $updatedTicket->toPayload($setting),
            'state' => $this->buildStatePayload($request->user()),
        ]);
    }

    public function recallTicketByToken(Request $request, string $token, QueueTicket $ticket): JsonResponse
    {
        $resolved = $this->resolveAuthorizedActiveCounter($request->user(), $token);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }

        if ($ticket->status !== QueueTicket::STATUS_CALLING || (int) $ticket->counter_number !== $resolved->number) {
            return response()->json([
                'message' => 'Hanya nomor yang sedang dipanggil di konter ini yang dapat dipanggil ulang.',
            ], 422);
        }

        if ($ticket->last_recalled_at) {
            $elapsed = (int) $ticket->last_recalled_at->diffInSeconds(now(), false);
            if ($elapsed < 60) {
                $remaining = max(1, 60 - $elapsed);

                return response()->json([
                    'message' => "Tunggu {$remaining} detik lagi sebelum memanggil ulang.",
                    'retry_after_seconds' => $remaining,
                ], 429);
            }
        }

        DB::transaction(function () use ($ticket): void {
            $setting = QueueSetting::query()->lockForUpdate()->first() ?? QueueSetting::current();

            $ticket->update([
                'call_count' => $ticket->call_count + 1,
                'last_recalled_at' => now(),
            ]);

            $setting->update([
                'last_call_event_id' => ((int) $setting->last_call_event_id) + 1,
                'last_called_ticket_id' => $ticket->id,
            ]);
        });

        $setting = QueueSetting::current();

        return response()->json([
            'message' => "Memanggil ulang {$ticket->ticket_code} ke {$setting->counterName($resolved->number)}.",
            'ticket' => $ticket->fresh()->toPayload($setting),
            'state' => $this->buildStatePayload($request->user()),
        ]);
    }

    public function serveTicketByToken(Request $request, string $token, QueueTicket $ticket): JsonResponse
    {
        $resolved = $this->resolveAuthorizedActiveCounter($request->user(), $token);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }

        if ((int) $ticket->counter_number !== $resolved->number) {
            return response()->json([
                'message' => 'Tiket ini bukan milik konter Anda.',
            ], 403);
        }

        $ticket->update([
            'status' => QueueTicket::STATUS_SERVED,
            'served_at' => now(),
        ]);

        $setting = QueueSetting::current();
        if ((int) $setting->last_called_ticket_id === (int) $ticket->id) {
            $setting->update(['last_called_ticket_id' => null]);
        }

        return response()->json([
            'message' => "Antrian {$ticket->ticket_code} ditandai selesai.",
            'ticket' => $ticket->fresh()->toPayload($setting),
            'state' => $this->buildStatePayload($request->user()),
        ]);
    }

    public function skipTicketByToken(Request $request, string $token, QueueTicket $ticket): JsonResponse
    {
        $resolved = $this->resolveAuthorizedActiveCounter($request->user(), $token);
        if ($resolved instanceof JsonResponse) {
            return $resolved;
        }

        if ((int) $ticket->counter_number !== $resolved->number) {
            return response()->json([
                'message' => 'Tiket ini bukan milik konter Anda.',
            ], 403);
        }

        $ticket->update([
            'status' => QueueTicket::STATUS_SKIPPED,
            'counter_number' => null,
        ]);

        $setting = QueueSetting::current();
        if ((int) $setting->last_called_ticket_id === (int) $ticket->id) {
            $setting->update(['last_called_ticket_id' => null]);
        }

        return response()->json([
            'message' => "Antrian {$ticket->ticket_code} dilewati.",
            'ticket' => $ticket->fresh()->toPayload($setting),
            'state' => $this->buildStatePayload($request->user()),
        ]);
    }

    public function reset(Request $request): JsonResponse
    {
        $seedDefault = (bool) $request->boolean('seed_default', false);

        DB::transaction(function () use ($seedDefault): void {
            QueueTicket::query()->delete();
            $setting = QueueSetting::query()->lockForUpdate()->first() ?? QueueSetting::current();
            $setting->update([
                'last_rotated_counter' => 0,
                'last_called_ticket_id' => null,
            ]);

            if ($seedDefault) {
                $today = now()->toDateString();
                for ($i = 0; $i < 3; $i++) {
                    $seq = $setting->queue_start_number + $i;
                    QueueTicket::query()->create([
                        'session_date' => $today,
                        'prefix' => $setting->queue_prefix,
                        'sequence_number' => $seq,
                        'ticket_code' => $setting->formatTicketCode($seq),
                        'status' => QueueTicket::STATUS_WAITING,
                        'call_count' => 0,
                    ]);
                }
            }
        });

        return response()->json([
            'message' => $seedDefault
                ? 'Antrian direset dan 3 nomor awal disiapkan.'
                : 'Semua nomor antrian berhasil direset.',
            'state' => $this->buildStatePayload($request->user()),
        ]);
    }

    private function resolveAuthorizedActiveCounter(?User $user, string $token): Counter|JsonResponse
    {
        $counter = Counter::findByToken($token);
        if (! $counter) {
            return response()->json([
                'message' => 'Tautan token konter tidak valid atau sudah diacak ulang.',
            ], 404);
        }

        if (! $user || ! $user->canOperateCounter($counter)) {
            return response()->json([
                'message' => 'Akses ditolak. Anda tidak memiliki izin mengoperasikan konter ini.',
            ], 403);
        }

        $setting = QueueSetting::current();
        $label = trim($setting->counter_label ?: 'Konter');
        $activeCounters = max(1, min(10, (int) $setting->active_counters));
        if ($counter->number > $activeCounters) {
            return response()->json([
                'message' => "{$label} ini saat ini tidak aktif ({$label} aktif: 1–{$activeCounters}).",
            ], 422);
        }

        return $counter;
    }

    private function createTickets(int $count, ?string $rawNotes, ?User $user): JsonResponse
    {
        $notes = $rawNotes !== null ? trim($rawNotes) : null;

        $created = DB::transaction(function () use ($count, $notes): array {
            $setting = QueueSetting::query()->lockForUpdate()->first() ?? QueueSetting::current();
            $nextSeq = $this->nextSequenceNumber($setting);
            $today = now()->toDateString();
            $tickets = [];

            for ($i = 0; $i < $count; $i++) {
                $seq = $nextSeq + $i;
                $tickets[] = QueueTicket::query()->create([
                    'session_date' => $today,
                    'prefix' => $setting->queue_prefix,
                    'sequence_number' => $seq,
                    'ticket_code' => $setting->formatTicketCode($seq),
                    'status' => QueueTicket::STATUS_WAITING,
                    'call_count' => 0,
                    'notes' => $notes !== '' ? $notes : null,
                ]);
            }

            return $tickets;
        });

        $setting = QueueSetting::current();

        return response()->json([
            'message' => $count === 1
                ? "Nomor antrian {$created[0]->ticket_code} berhasil dibuat."
                : "{$count} nomor antrian berhasil dibuat.",
            'tickets' => array_map(fn (QueueTicket $ticket) => $ticket->toPayload($setting), $created),
            'ticket' => $created[0]->toPayload($setting),
            'state' => $this->buildStatePayload($user),
        ], 201);
    }

    private function dispatchNextToCounter(Counter $counter, bool $autoIssue, ?User $user): JsonResponse
    {
        $counterNumber = $counter->number;

        $calledTicket = DB::transaction(function () use ($counterNumber, $autoIssue): ?QueueTicket {
            $setting = QueueSetting::query()->lockForUpdate()->first() ?? QueueSetting::current();

            $nextWaiting = QueueTicket::query()
                ->where('status', QueueTicket::STATUS_WAITING)
                ->orderBy('sequence_number')
                ->orderBy('id')
                ->lockForUpdate()
                ->first();

            if (! $nextWaiting && $autoIssue) {
                $seq = $this->nextSequenceNumber($setting);
                $nextWaiting = QueueTicket::query()->create([
                    'session_date' => now()->toDateString(),
                    'prefix' => $setting->queue_prefix,
                    'sequence_number' => $seq,
                    'ticket_code' => $setting->formatTicketCode($seq),
                    'status' => QueueTicket::STATUS_WAITING,
                    'call_count' => 0,
                ]);
            }

            if (! $nextWaiting) {
                return null;
            }

            QueueTicket::query()
                ->where('counter_number', $counterNumber)
                ->where('status', QueueTicket::STATUS_CALLING)
                ->update([
                    'status' => QueueTicket::STATUS_SERVED,
                    'served_at' => now(),
                ]);

            $nextWaiting->update([
                'counter_number' => $counterNumber,
                'status' => QueueTicket::STATUS_CALLING,
                'call_count' => $nextWaiting->call_count + 1,
                'called_at' => now(),
                'last_recalled_at' => null,
            ]);

            $setting->update([
                'last_rotated_counter' => $counterNumber,
                'last_call_event_id' => ((int) $setting->last_call_event_id) + 1,
                'last_called_ticket_id' => $nextWaiting->id,
            ]);

            return $nextWaiting->fresh();
        });

        if (! $calledTicket) {
            return response()->json([
                'message' => 'Tidak ada nomor antrian yang sedang menunggu.',
                'state' => $this->buildStatePayload($user),
            ], 422);
        }

        $setting = QueueSetting::current();

        return response()->json([
            'message' => "Memanggil {$calledTicket->ticket_code} ke {$setting->counterName($counterNumber)}.",
            'ticket' => $calledTicket->toPayload($setting),
            'state' => $this->buildStatePayload($user),
        ]);
    }

    private function nextSequenceNumber(QueueSetting $setting): int
    {
        $maxSeq = QueueTicket::query()
            ->where('prefix', $setting->queue_prefix)
            ->max('sequence_number');

        if ($maxSeq === null) {
            return max(1, (int) $setting->queue_start_number);
        }

        return max((int) $setting->queue_start_number, ((int) $maxSeq) + 1);
    }

    private function buildStatePayload(?User $user): array
    {
        $setting = QueueSetting::current();
        $activeCounters = max(1, min(10, (int) $setting->active_counters));
        $nextRotationCounter = ($setting->last_rotated_counter % $activeCounters) + 1;
        $counterModels = Counter::ensureAllExist()->keyBy('number');
        $isAdmin = $user?->isAdmin() ?? false;

        $callingTickets = QueueTicket::query()
            ->where('status', QueueTicket::STATUS_CALLING)
            ->orderByRaw('COALESCE(last_recalled_at, called_at) DESC')
            ->orderByDesc('id')
            ->get();

        $callingByCounter = $callingTickets->keyBy('counter_number');

        $servedCountsByCounter = QueueTicket::query()
            ->selectRaw('counter_number, COUNT(*) as aggregate')
            ->where('status', QueueTicket::STATUS_SERVED)
            ->whereNotNull('counter_number')
            ->groupBy('counter_number')
            ->pluck('aggregate', 'counter_number');

        $counters = [];
        for ($i = 1; $i <= $activeCounters; $i++) {
            $current = $callingByCounter->get($i);
            $counterModel = $counterModels->get($i);
            $canSeeToken = $isAdmin || ($user && $counterModel && (int) $user->counter_id === (int) $counterModel->id);

            $row = [
                'number' => $i,
                'name' => $setting->counterName($i),
                'current_ticket' => $current?->toPayload($setting),
                'served_count' => (int) ($servedCountsByCounter[$i] ?? 0),
                'is_next_rotation' => $i === $nextRotationCounter,
            ];

            if ($canSeeToken && $counterModel) {
                $row['access_token'] = $counterModel->access_token;
            }
            if ($isAdmin && $counterModel?->operator) {
                $row['operator_username'] = $counterModel->operator->username;
            }

            $counters[] = $row;
        }

        $latestCall = $callingTickets
            ->filter(fn (QueueTicket $ticket) => $ticket->counter_number !== null && $ticket->counter_number <= $activeCounters)
            ->first()
            ?? $callingTickets->first();

        $eventTicket = $setting->last_called_ticket_id
            ? $callingTickets->firstWhere('id', (int) $setting->last_called_ticket_id)
            : null;

        $callEvent = [
            'id' => (int) ($setting->last_call_event_id ?? 0),
            'ticket_id' => $eventTicket?->id,
            'ticket_code' => $eventTicket?->ticket_code,
            'counter_number' => $eventTicket?->counter_number,
            'counter_name' => $eventTicket && $eventTicket->counter_number
                ? $setting->counterName($eventTicket->counter_number)
                : null,
            'call_count' => $eventTicket?->call_count ?? 0,
        ];

        $waiting = QueueTicket::query()
            ->where('status', QueueTicket::STATUS_WAITING)
            ->orderBy('sequence_number')
            ->orderBy('id')
            ->limit(60)
            ->get();

        $skipped = $user
            ? QueueTicket::query()
                ->where('status', QueueTicket::STATUS_SKIPPED)
                ->orderByDesc('updated_at')
                ->limit(30)
                ->get()
            : collect();

        $recentServed = $user
            ? QueueTicket::query()
                ->where('status', QueueTicket::STATUS_SERVED)
                ->orderByDesc('served_at')
                ->orderByDesc('id')
                ->limit(20)
                ->get()
            : collect();

        $counts = QueueTicket::query()
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $waitingCount = (int) ($counts[QueueTicket::STATUS_WAITING] ?? 0);
        $callingCount = (int) ($counts[QueueTicket::STATUS_CALLING] ?? 0);
        $servedCount = (int) ($counts[QueueTicket::STATUS_SERVED] ?? 0);
        $skippedCount = (int) ($counts[QueueTicket::STATUS_SKIPPED] ?? 0);

        $nextSeq = $this->nextSequenceNumber($setting);

        return [
            'settings' => $setting->toPayload(),
            'counters' => $counters,
            'next_rotation_counter' => $nextRotationCounter,
            'latest_call' => $latestCall?->toPayload($setting),
            'call_event' => $callEvent,
            'recall_cooldown_seconds' => 60,
            'waiting' => $waiting->map(fn (QueueTicket $t) => $t->toPayload($setting))->values(),
            'skipped' => $skipped->map(fn (QueueTicket $t) => $t->toPayload($setting))->values(),
            'recent_served' => $recentServed->map(fn (QueueTicket $t) => $t->toPayload($setting))->values(),
            'stats' => [
                'total' => $waitingCount + $callingCount + $servedCount + $skippedCount,
                'waiting' => $waitingCount,
                'calling' => $callingCount,
                'served' => $servedCount,
                'skipped' => $skippedCount,
                'next_sequence' => $nextSeq,
                'next_preview_code' => $setting->formatTicketCode($nextSeq),
            ],
            'server_time' => now()->toIso8601String(),
        ];
    }
}
