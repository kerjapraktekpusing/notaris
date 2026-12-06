<?php

namespace App\Services;

use App\Enums\DeedStage;
use App\Enums\DraftStatus;
use App\Enums\PaymentStatus;
use App\Models\DeedCase;
use App\Models\Document;
use App\Models\Payment;
use Illuminate\Database\Eloquent\Collection;

class ApprovalQueryService
{
    /** @var array<string, mixed>|null */
    private ?array $historyCache = null;

    public function __construct(
        private readonly NotarisStatsService $stats,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function getNotarisPendingData(): array
    {
        // Hanya tampilkan pembayaran Pelunasan yang menunggu ACC (DP diaudit di Verifikasi I Tahap 4)
        $pendingPayments = Payment::query()
            ->with([
                'deedCase:id,client_id,nomor,jenis_akta,current_stage',
                'deedCase.client:id,nama,jenis',
                'deedCase.client.company:id,client_id,nama',
                'submitter:id,name',
            ])
            ->where('status', PaymentStatus::MENUNGGU)
            ->whereHas('deedCase', fn ($q) => $q->where('current_stage', DeedStage::PELUNASAN_BIAYA->value))
            ->latest()
            ->get();

        // Single query untuk Verifikasi I (Tahap 4: Draf + Dokumen + DP) & Verifikasi II (Tahap 10: Finalisasi + Pelunasan)
        $activeCases = DeedCase::query()
            ->select([
                'id',
                'client_id',
                'nomor',
                'jenis_akta',
                'is_badan_usaha',
                'current_stage',
                'is_completed',
                'draft_status',
                'doc_approval_status',
                'biaya',
                'tanggal_ttd_minuta',
                'nomor_akta',
                'tanggal_akta',
                'nomor_sk_ahu',
                'tanggal_sk_ahu',
                'tanggal_pemilik_manfaat',
                'status_pemilik_manfaat',
                'nomor_tbnri',
                'tanggal_tbnri',
                'nib_perusahaan',
                'kbli_oss',
                'updated_at',
            ])
            ->with(['client:id,nama,jenis', 'client.company:id,client_id,nama'])
            ->withCount('documents')
            ->withSum(['payments as terbayar' => fn ($q) => $q->where('status', PaymentStatus::LUNAS)], 'jumlah')
            ->withExists(['payments as has_pending_payment' => fn ($q) => $q->where('status', PaymentStatus::MENUNGGU)])
            ->where(function ($query): void {
                $query->where('draft_status', DraftStatus::PENDING_APPROVAL)
                    ->orWhere(function ($q): void {
                        $q->where('is_completed', false)
                            ->where('current_stage', DeedStage::PELUNASAN_BIAYA->value);
                    });
            })
            ->latest('updated_at')
            ->get();

        $draftCases = $activeCases->filter(
            fn (DeedCase $c): bool => $c->draft_status === DraftStatus::PENDING_APPROVAL,
        );
        if ($draftCases->isNotEmpty()) {
            $draftCases->load([
                'documents:id,deed_case_id,client_id,kategori,nama,nomor_dokumen,tanggal_dokumen,file_path,file_name,mime_type,is_complete_checked,is_verified,is_rejected,catatan_notaris',
                'payments:id,deed_case_id,no_inv,payment_type,jumlah,metode,status,tanggal_bayar,bukti_path,bukti_name,bukti_mime',
                'histories' => fn ($q) => $q->whereIn('action', ['draft_requested', 'revision_requested'])->latest('id'),
            ]);
        }

        $pendingDrafts = $draftCases
            ->values()
            ->map(fn (DeedCase $c): array => [
                'id' => $c->id,
                'client_id' => $c->client_id,
                'nomor' => $c->nomor,
                'jenis_akta' => $c->jenis_akta,
                'client_name' => $c->client->displayName(),
                'documents_count' => $c->documents_count,
                'draft_files_count' => $c->documents->where('kategori', 'Draft Akta')->count(),
                'draft_status' => $c->draft_status->value,
                'current_stage_order' => $c->current_stage->order(),
                'current_stage_label' => $c->current_stage->label(),
                'latest_note' => $c->histories->first()?->notes,
                'biaya' => (float) $c->biaya,
                'terbayar' => (float) ($c->getAttribute('terbayar') ?? 0),
                'payments' => $c->payments,
                'documents' => $c->documents,
            ]);

        $finalCases = $activeCases->filter(
            fn (DeedCase $c): bool => ! $c->is_completed && $c->current_stage === DeedStage::PELUNASAN_BIAYA,
        );
        if ($finalCases->isNotEmpty()) {
            $finalCases->load([
                'payments:id,deed_case_id,no_inv,payment_type,jumlah,metode,status,tanggal_bayar,bukti_path,bukti_name,bukti_mime',
            ]);
        }

        $awaitingNotarisCases = $finalCases
            ->values()
            ->map(fn (DeedCase $c): array => [
                'id' => $c->id,
                'nomor' => $c->nomor,
                'jenis_akta' => $c->jenis_akta,
                'is_badan_usaha' => $c->is_badan_usaha,
                'client_name' => $c->client->displayName(),
                'current_stage' => $c->current_stage->value,
                'current_stage_order' => $c->current_stage->order(),
                'current_stage_label' => $c->current_stage->label(),
                'biaya' => (float) $c->biaya,
                'terbayar' => (float) ($c->getAttribute('terbayar') ?? 0),
                'tanggal_ttd_minuta' => $c->tanggal_ttd_minuta?->format('Y-m-d'),
                'nomor_akta' => $c->nomor_akta,
                'tanggal_akta' => $c->tanggal_akta?->format('Y-m-d'),
                'nomor_sk_ahu' => $c->nomor_sk_ahu,
                'tanggal_sk_ahu' => $c->tanggal_sk_ahu?->format('Y-m-d'),
                'tanggal_pemilik_manfaat' => $c->tanggal_pemilik_manfaat?->format('Y-m-d'),
                'status_pemilik_manfaat' => $c->status_pemilik_manfaat,
                'nomor_tbnri' => $c->nomor_tbnri,
                'tanggal_tbnri' => $c->tanggal_tbnri?->format('Y-m-d'),
                'nib_perusahaan' => $c->nib_perusahaan,
                'kbli_oss' => $c->kbli_oss,
                'has_pending_payment' => (bool) $c->getAttribute('has_pending_payment'),
                'payments' => $c->payments,
            ]);

        return [
            'pendingPayments' => $pendingPayments,
            'pendingDrafts' => $pendingDrafts,
            'pendingDocuments' => collect(),
            'pendingDocApprovals' => collect(),
            'awaitingNotarisCases' => $awaitingNotarisCases,
        ];
    }

    /**
     * Deferred history lists for the secondary tab ("Hasil Persetujuan").
     *
     * @return array<string, mixed>
     */
    public function getNotarisHistoryData(): array
    {
        if ($this->historyCache !== null) {
            return $this->historyCache;
        }

        $decidedPayments = Payment::query()
            ->with([
                'deedCase:id,client_id,nomor,jenis_akta',
                'deedCase.client:id,nama,jenis',
                'deedCase.client.company:id,client_id,nama',
                'confirmer:id,name',
            ])
            ->whereIn('status', [PaymentStatus::LUNAS->value, PaymentStatus::DITOLAK->value])
            ->latest('confirmed_at')
            ->limit(30)
            ->get();

        $decidedDocuments = Document::query()
            ->select([
                'id',
                'client_id',
                'deed_case_id',
                'kategori',
                'nama',
                'nomor_dokumen',
                'tanggal_dokumen',
                'file_path',
                'file_name',
                'mime_type',
                'is_verified',
                'is_rejected',
                'catatan_notaris',
                'verified_by',
                'verified_at',
            ])
            ->with([
                'client:id,nama,jenis',
                'client.company:id,client_id,nama',
                'deedCase:id,nomor,jenis_akta',
                'verifier:id,name',
            ])
            ->where(fn ($q) => $q->where('is_verified', true)->orWhere('is_rejected', true))
            ->latest('verified_at')
            ->limit(30)
            ->get();

        $decidedDrafts = DeedCase::query()
            ->select(['id', 'client_id', 'nomor', 'jenis_akta', 'draft_status', 'draft_approved_by', 'draft_approved_at', 'updated_at'])
            ->with([
                'client:id,nama,jenis',
                'client.company:id,client_id,nama',
                'draftApprover:id,name',
                'histories' => fn ($q) => $q->whereIn('action', ['draft_approved', 'revision_requested'])->latest('id'),
            ])
            ->whereIn('draft_status', [DraftStatus::APPROVED->value, DraftStatus::REVISION_REQUESTED->value])
            ->latest('updated_at')
            ->limit(30)
            ->get()
            ->map(fn (DeedCase $c): array => [
                'id' => $c->id,
                'nomor' => $c->nomor,
                'jenis_akta' => $c->jenis_akta,
                'client_name' => $c->client->displayName(),
                'draft_status' => $c->draft_status->value,
                'draft_approver_name' => $c->draftApprover?->name,
                'draft_approved_at' => $c->draft_approved_at?->toISOString(),
                'latest_note' => $c->histories->first()?->notes,
                'updated_at' => $c->updated_at?->toISOString(),
            ]);

        $decidedDocApprovals = DeedCase::query()
            ->select(['id', 'client_id', 'nomor', 'jenis_akta', 'doc_approval_status', 'doc_approved_by', 'doc_approval_notes', 'doc_approved_at', 'updated_at'])
            ->with(['client:id,nama,jenis', 'client.company:id,client_id,nama', 'docApprover:id,name'])
            ->whereIn('doc_approval_status', ['approved', 'rejected'])
            ->latest('updated_at')
            ->limit(30)
            ->get()
            ->map(fn (DeedCase $c): array => [
                'id' => $c->id,
                'nomor' => $c->nomor,
                'jenis_akta' => $c->jenis_akta,
                'client_name' => $c->client->displayName(),
                'doc_approval_status' => $c->doc_approval_status,
                'doc_approver_name' => $c->docApprover?->name,
                'doc_approval_notes' => $c->doc_approval_notes,
                'doc_approved_at' => $c->doc_approved_at?->toISOString(),
                'updated_at' => $c->updated_at?->toISOString(),
            ]);

        return $this->historyCache = [
            'decidedPayments' => $decidedPayments,
            'decidedDocuments' => $decidedDocuments,
            'decidedDrafts' => $decidedDrafts,
            'decidedDocApprovals' => $decidedDocApprovals,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function getStaffData(): array
    {
        $payments = Payment::query()
            ->with([
                'deedCase:id,client_id,nomor,jenis_akta,current_stage',
                'deedCase.client:id,nama,jenis',
                'deedCase.client.company:id,client_id,nama',
                'confirmer:id,name',
            ])
            ->where(function ($q): void {
                $q->where('status', PaymentStatus::DITOLAK->value)
                    ->orWhere(function ($sub): void {
                        $sub->where('status', PaymentStatus::MENUNGGU->value)
                            ->whereHas('deedCase', fn ($cq) => $cq->where('current_stage', DeedStage::PELUNASAN_BIAYA->value));
                    });
            })
            ->latest('updated_at')
            ->get();

        $documents = Document::query()
            ->select([
                'id',
                'client_id',
                'deed_case_id',
                'kategori',
                'nama',
                'nomor_dokumen',
                'tanggal_dokumen',
                'file_path',
                'file_name',
                'mime_type',
                'is_complete_checked',
                'is_verified',
                'is_rejected',
                'catatan_notaris',
                'verified_by',
                'created_at',
                'updated_at',
            ])
            ->with([
                'client:id,nama,jenis',
                'client.company:id,client_id,nama',
                'deedCase:id,nomor,jenis_akta,current_stage,is_completed',
                'verifier:id,name',
            ])
            ->where('is_rejected', true)
            ->latest('updated_at')
            ->get()
            ->map(fn (Document $doc): array => $this->serializeDocumentWithStage($doc));

        /** @var Collection<int, DeedCase> $staffCases */
        $staffCases = DeedCase::query()
            ->select([
                'id',
                'client_id',
                'nomor',
                'jenis_akta',
                'is_badan_usaha',
                'current_stage',
                'is_completed',
                'draft_status',
                'draft_approved_by',
                'draft_approved_at',
                'biaya',
                'tanggal_ttd_minuta',
                'nomor_akta',
                'nomor_sk_ahu',
                'nib_perusahaan',
                'updated_at',
            ])
            ->with([
                'client:id,nama,jenis',
                'client.company:id,client_id,nama',
                'draftApprover:id,name',
            ])
            ->withCount('documents')
            ->withSum(['payments as terbayar' => fn ($q) => $q->where('status', PaymentStatus::LUNAS)], 'jumlah')
            ->withExists(['payments as has_pending_payment' => fn ($q) => $q->where('status', PaymentStatus::MENUNGGU)])
            ->where(function ($query): void {
                $query->whereIn('draft_status', [
                    DraftStatus::PENDING_APPROVAL->value,
                    DraftStatus::REVISION_REQUESTED->value,
                ])->orWhere(function ($q): void {
                    $q->where('is_completed', false)
                        ->where('current_stage', DeedStage::PELUNASAN_BIAYA->value);
                });
            })
            ->latest('updated_at')
            ->get();

        $draftCases = $staffCases->filter(
            fn (DeedCase $c): bool => in_array($c->draft_status, [DraftStatus::PENDING_APPROVAL, DraftStatus::REVISION_REQUESTED], true),
        );
        if ($draftCases->isNotEmpty()) {
            $draftCases->load([
                'documents:id,deed_case_id,client_id,kategori,nama,nomor_dokumen,tanggal_dokumen,file_path,file_name,mime_type,is_verified,is_rejected,catatan_notaris',
                'histories' => fn ($q) => $q->whereIn('action', ['draft_approved', 'revision_requested'])->latest('id'),
            ]);
        }

        $drafts = $draftCases
            ->values()
            ->map(fn (DeedCase $c): array => [
                'id' => $c->id,
                'client_id' => $c->client_id,
                'nomor' => $c->nomor,
                'jenis_akta' => $c->jenis_akta,
                'client_name' => $c->client->displayName(),
                'draft_status' => $c->draft_status->value,
                'draft_approver_name' => $c->draftApprover?->name,
                'draft_approved_at' => $c->draft_approved_at?->toISOString(),
                'latest_note' => $c->histories->first()?->notes,
                'current_stage_order' => $c->current_stage->order(),
                'current_stage_label' => $c->current_stage->label(),
                'documents' => $c->documents,
                'updated_at' => $c->updated_at?->toISOString(),
            ]);

        $awaitingNotarisCases = $staffCases
            ->filter(fn (DeedCase $c): bool => ! $c->is_completed && $c->current_stage === DeedStage::PELUNASAN_BIAYA)
            ->values()
            ->map(fn (DeedCase $c): array => [
                'id' => $c->id,
                'nomor' => $c->nomor,
                'jenis_akta' => $c->jenis_akta,
                'is_badan_usaha' => $c->is_badan_usaha,
                'client_name' => $c->client->displayName(),
                'current_stage' => $c->current_stage->value,
                'current_stage_order' => $c->current_stage->order(),
                'current_stage_label' => $c->current_stage->label(),
                'biaya' => (float) $c->biaya,
                'terbayar' => (float) ($c->getAttribute('terbayar') ?? 0),
                'tanggal_ttd_minuta' => $c->tanggal_ttd_minuta?->format('Y-m-d'),
                'nomor_akta' => $c->nomor_akta,
                'nomor_sk_ahu' => $c->nomor_sk_ahu,
                'nib_perusahaan' => $c->nib_perusahaan,
                'has_pending_payment' => (bool) $c->getAttribute('has_pending_payment'),
            ]);

        return [
            'payments' => $payments,
            'documents' => $documents,
            'drafts' => $drafts,
            'docApprovals' => collect(),
            'awaitingNotarisCases' => $awaitingNotarisCases,
            'clients' => $this->stats->clientOptions(),
            'cases' => $this->stats->caseOptions(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeDocumentWithStage(Document $doc): array
    {
        $arr = $doc->toArray();
        if ($doc->deedCase) {
            $arr['deed_case']['current_stage_order'] = $doc->deedCase->current_stage->order();
            $arr['deed_case']['current_stage_label'] = $doc->deedCase->current_stage->label();
        }

        return $arr;
    }
}
