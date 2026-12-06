import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Download, Eye, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmNoteDialog } from '@/components/notaris/confirm-note-dialog';
import {
    PaginationBar,
    type PaginatedData,
} from '@/components/notaris/pagination-bar';
import { SearchInput } from '@/components/notaris/search-input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDebouncedCallback } from '@/hooks/use-debounced-callback';
import AppLayout from '@/layouts/app-layout';
import { exportCsv, formatDate } from '@/lib/format';
import documentsRoute from '@/routes/documents';
import type {
    Auth,
    BreadcrumbItem,
    DocumentItem,
    NotarisConfig,
} from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Manajemen Dokumen', href: documentsRoute.index() },
];

export default function DocumentsIndex({
    documents,
    clients,
    cases,
    filters,
}: {
    documents: PaginatedData<DocumentItem>;
    clients: { id: number; label: string }[];
    cases: { id: number; client_id: number; label: string }[];
    filters: { search: string; kategori: string; per_page?: number };
}) {
    const { auth, notarisConfig } = usePage<{
        auth: Auth;
        notarisConfig: NotarisConfig;
    }>().props;
    const isNotaris = auth?.user?.is_notaris ?? false;

    const documentList = documents.data;
    const [search, setSearch] = useState(filters.search ?? '');
    const [kategori, setKategori] = useState(filters.kategori ?? 'semua');
    const [perPage, setPerPage] = useState<number>(filters.per_page ?? 25);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingDoc, setEditingDoc] = useState<DocumentItem | null>(null);
    const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [fileError, setFileError] = useState<string | null>(null);

    const form = useForm<{
        client_id: string;
        deed_case_id: string;
        kategori: string;
        nama: string;
        nomor_dokumen: string;
        tanggal_dokumen: string;
        keterangan: string;
        is_complete_checked: boolean;
        file: File | null;
    }>({
        client_id: clients[0]?.id ? String(clients[0].id) : '',
        deed_case_id: '',
        kategori: notarisConfig.kategoriDokumen[0] ?? 'KTP',
        nama: '',
        nomor_dokumen: '',
        tanggal_dokumen: new Date().toISOString().slice(0, 10),
        keterangan: '',
        is_complete_checked: false,
        file: null,
    });

    const applyFilter = (
        nextSearch: string,
        nextKat: string,
        nextPerPage = perPage,
        nextPage = 1,
    ) => {
        const params: Record<string, string | number> = {};
        if (nextSearch) params.search = nextSearch;
        if (nextKat !== 'semua') params.kategori = nextKat;
        if (nextPerPage !== 25) params.per_page = nextPerPage;
        if (nextPage > 1) params.page = nextPage;
        router.get(documentsRoute.index().url, params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const debouncedApplyFilter = useDebouncedCallback(
        (nextSearch: string, nextKat: string) =>
            applyFilter(nextSearch, nextKat, perPage, 1),
        300,
    );

    const openCreate = () => {
        setEditingDoc(null);
        setFileError(null);
        form.setData({
            client_id: clients[0]?.id ? String(clients[0].id) : '',
            deed_case_id: '',
            kategori: notarisConfig.kategoriDokumen[0] ?? 'KTP',
            nama: '',
            nomor_dokumen: '',
            tanggal_dokumen: new Date().toISOString().slice(0, 10),
            keterangan: '',
            is_complete_checked: false,
            file: null,
        });
        setModalOpen(true);
    };

    const openEdit = (doc: DocumentItem) => {
        setEditingDoc(doc);
        setFileError(null);
        form.setData({
            client_id: String(doc.client_id),
            deed_case_id: doc.deed_case_id ? String(doc.deed_case_id) : '',
            kategori: doc.kategori,
            nama: doc.nama,
            nomor_dokumen: doc.nomor_dokumen ?? '',
            tanggal_dokumen: doc.tanggal_dokumen ?? '',
            keterangan: doc.keterangan ?? '',
            is_complete_checked: doc.is_complete_checked,
            file: null,
        });
        setModalOpen(true);
    };

    const handleFileChange = (file: File | null) => {
        if (file && file.size > notarisConfig.maxFileKb * 1024) {
            setFileError(
                `Ukuran file melebihi batas maksimal ${notarisConfig.maxFileKb / 1024} MB.`,
            );
            form.setData('file', null);
            return;
        }
        setFileError(null);
        form.setData('file', file);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (fileError) return;

        if (editingDoc) {
            router.post(
                documentsRoute.update(editingDoc.id).url,
                { _method: 'put', ...form.data },
                {
                    forceFormData: true,
                    onSuccess: () => setModalOpen(false),
                },
            );
        } else {
            form.post(documentsRoute.store().url, {
                forceFormData: true,
                onSuccess: () => setModalOpen(false),
            });
        }
    };

    const handleDelete = () => {
        if (!deleteTarget) return;
        setDeleting(true);
        router.delete(documentsRoute.destroy(deleteTarget.id).url, {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setDeleteTarget(null);
            },
        });
    };

    const handleExport = () => {
        exportCsv(
            'daftar-dokumen',
            documentList.map((d) => ({
                Nama: d.nama,
                Kategori: d.kategori,
                Nomor: d.nomor_dokumen ?? '',
                Klien: d.client?.nama ?? '',
                Berkas: d.deed_case?.nomor ?? '',
                Tanggal: d.tanggal_dokumen ?? '',
                KelengkapanStaf: d.is_complete_checked ? 'Lengkap' : 'Belum',
                VerifikasiNotaris: d.is_verified ? 'Sah' : 'Belum',
                File: d.file_name ?? '',
            })),
        );
    };

    const selectCls =
        'flex h-9 w-full rounded-xl border border-input bg-background/85 px-3 py-1 text-sm text-foreground shadow-xs transition-[color,box-shadow,border-color] focus-visible:border-amber-500/60 focus-visible:ring-2 focus-visible:ring-amber-500/20 focus-visible:outline-none';

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Manajemen Dokumen — Notaris Suite" />
            <div className="flex flex-1 flex-col gap-5 p-4 md:p-6">
                <div className="relative overflow-hidden rounded-2xl border border-amber-500/20 bg-gradient-to-br from-card via-card to-amber-50/45 p-5 shadow-xs dark:to-amber-950/20">
                    <div className="pointer-events-none absolute -top-14 -right-14 size-44 rounded-full bg-amber-400/15 blur-3xl dark:bg-amber-500/10" />
                    <div className="relative flex flex-wrap items-center justify-between gap-4">
                        <div className="space-y-1">
                            <p className="text-[11px] font-semibold tracking-[0.2em] text-amber-700 uppercase dark:text-amber-400/90">
                                Berkas & Lampiran
                            </p>
                            <h1 className="font-serif text-2xl font-bold tracking-tight text-foreground">
                                Manajemen Dokumen
                            </h1>
                            <p className="text-sm text-muted-foreground">
                                Dokumen persyaratan klien, salinan akta, SK AHU,
                                TBNRI, dan NIB (maks 2 MB/file).
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleExport}
                                disabled={documentList.length === 0}
                            >
                                <Download className="mr-1.5 size-4" /> Ekspor
                                CSV
                            </Button>
                            <Button
                                size="sm"
                                onClick={openCreate}
                                disabled={clients.length === 0}
                            >
                                <Plus className="mr-1.5 size-4" /> Tambah
                                Dokumen
                            </Button>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/15 bg-card/85 p-3 shadow-xs">
                    <SearchInput
                        value={search}
                        onChange={(val) => {
                            setSearch(val);
                            debouncedApplyFilter(val, kategori);
                        }}
                        placeholder="Cari nama / nomor dokumen…"
                        ariaLabel="Cari dokumen berdasarkan nama, nomor, atau klien"
                        className="flex-1 sm:max-w-xs"
                    />
                    <select
                        className={`${selectCls} sm:max-w-56`}
                        aria-label="Filter kategori dokumen"
                        value={kategori}
                        onChange={(e) => {
                            setKategori(e.target.value);
                            applyFilter(search, e.target.value);
                        }}
                    >
                        <option value="semua">Semua kategori</option>
                        {notarisConfig.kategoriDokumen.map((k) => (
                            <option key={k} value={k}>
                                {k}
                            </option>
                        ))}
                    </select>
                    {(search !== '' || kategori !== 'semua') && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                                setSearch('');
                                setKategori('semua');
                                applyFilter('', 'semua');
                            }}
                        >
                            Reset Filter
                        </Button>
                    )}
                    <Badge
                        variant="secondary"
                        className="border border-amber-500/20 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                    >
                        {documents.total} dokumen
                    </Badge>
                </div>

                <div className="overflow-hidden rounded-2xl border border-amber-500/20 bg-card shadow-xs">
                    {documentList.length === 0 ? (
                        <div className="py-12 text-center text-sm text-muted-foreground">
                            Belum ada dokumen tersimpan.
                        </div>
                    ) : (
                        <div className="divide-y divide-border/70">
                            {documentList.map((d) => (
                                <div
                                    key={d.id}
                                    className="flex flex-wrap items-center gap-3 p-4 transition-colors hover:bg-amber-500/5"
                                >
                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-700 ring-1 ring-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300">
                                        <FileText className="size-5" />
                                    </div>
                                    <div className="min-w-48 flex-1">
                                        <div className="font-semibold">
                                            {d.nama}
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            {d.kategori} •{' '}
                                            {d.client?.company?.nama ||
                                                d.client?.nama}
                                            {d.nomor_dokumen
                                                ? ` • No. ${d.nomor_dokumen}`
                                                : ''}{' '}
                                            • {formatDate(d.tanggal_dokumen)}
                                            {d.file_name
                                                ? ` • ${d.file_name}`
                                                : ''}
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {d.deed_case && (
                                            <Badge variant="outline">
                                                {d.deed_case.nomor}
                                            </Badge>
                                        )}
                                        <Badge
                                            variant={
                                                d.is_rejected
                                                    ? 'destructive'
                                                    : d.is_verified
                                                      ? 'default'
                                                      : 'secondary'
                                            }
                                        >
                                            {d.is_rejected
                                                ? 'Ditolak Notaris'
                                                : d.is_verified
                                                  ? 'Sah (Notaris)'
                                                  : d.is_complete_checked
                                                    ? 'Lengkap (Staf)'
                                                    : 'Belum Diperiksa'}
                                        </Badge>
                                        {d.catatan_notaris && (
                                            <span className="text-xs text-muted-foreground">
                                                ({d.catatan_notaris})
                                            </span>
                                        )}
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => {
                                                if (
                                                    d.mime_type ===
                                                    'application/pdf'
                                                ) {
                                                    window.open(
                                                        documentsRoute.download(
                                                            d.id,
                                                        ).url,
                                                        '_blank',
                                                        'noopener,noreferrer',
                                                    );
                                                    return;
                                                }
                                                setPreviewDoc(d);
                                            }}
                                            title="Pratinjau dokumen"
                                            aria-label={`Pratinjau dokumen ${d.nama}`}
                                        >
                                            <Eye
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => openEdit(d)}
                                            title="Edit dokumen"
                                            aria-label={`Edit dokumen ${d.nama}`}
                                        >
                                            <Pencil
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                        </Button>
                                        {isNotaris && (
                                            <Button
                                                size="sm"
                                                variant="destructive"
                                                onClick={() =>
                                                    setDeleteTarget(d)
                                                }
                                                title="Hapus dokumen"
                                                aria-label={`Hapus dokumen ${d.nama}`}
                                            >
                                                <Trash2
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                    {documentList.length > 0 && (
                        <div className="border-t border-amber-500/15 bg-amber-500/[0.03] px-4 py-3">
                            <PaginationBar
                                data={documents}
                                perPage={perPage}
                                onPageChange={(page) =>
                                    applyFilter(search, kategori, perPage, page)
                                }
                                onPerPageChange={(nextPerPage) => {
                                    setPerPage(nextPerPage);
                                    applyFilter(search, kategori, nextPerPage, 1);
                                }}
                                itemLabel="dokumen"
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Modal Tambah / Edit Dokumen */}
            <Dialog open={modalOpen} onOpenChange={setModalOpen}>
                <DialogContent className="w-[95vw] sm:max-w-4xl">
                    <DialogHeader>
                        <DialogTitle>
                            {editingDoc ? 'Edit Dokumen' : 'Tambah Dokumen'}
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1">
                                <Label>Klien *</Label>
                                <select
                                    className={selectCls}
                                    value={form.data.client_id}
                                    onChange={(e) =>
                                        form.setData(
                                            'client_id',
                                            e.target.value,
                                        )
                                    }
                                    required
                                >
                                    {clients.map((cl) => (
                                        <option key={cl.id} value={cl.id}>
                                            {cl.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-1">
                                <Label>Kaitkan ke Berkas Akta</Label>
                                <select
                                    className={selectCls}
                                    value={form.data.deed_case_id}
                                    onChange={(e) =>
                                        form.setData(
                                            'deed_case_id',
                                            e.target.value,
                                        )
                                    }
                                >
                                    <option value="">
                                        — tidak dikaitkan —
                                    </option>
                                    {cases.map((cs) => (
                                        <option key={cs.id} value={cs.id}>
                                            {cs.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-1">
                                <Label>Kategori *</Label>
                                <select
                                    className={selectCls}
                                    value={form.data.kategori}
                                    onChange={(e) =>
                                        form.setData('kategori', e.target.value)
                                    }
                                >
                                    {notarisConfig.kategoriDokumen.map((k) => (
                                        <option key={k} value={k}>
                                            {k}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-1">
                                <Label>Nama / Judul Dokumen *</Label>
                                <Input
                                    value={form.data.nama}
                                    onChange={(e) =>
                                        form.setData('nama', e.target.value)
                                    }
                                    required
                                />
                            </div>
                            <div className="space-y-1">
                                <Label>Nomor Dokumen</Label>
                                <Input
                                    value={form.data.nomor_dokumen}
                                    onChange={(e) =>
                                        form.setData(
                                            'nomor_dokumen',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                            <div className="space-y-1">
                                <Label>Tanggal Dokumen</Label>
                                <Input
                                    type="date"
                                    value={form.data.tanggal_dokumen}
                                    onChange={(e) =>
                                        form.setData(
                                            'tanggal_dokumen',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <Label>
                                Unggah Berkas (Maks 2 MB — PDF / Gambar)
                            </Label>
                            <Input
                                type="file"
                                accept=".pdf,image/*"
                                onChange={(e) =>
                                    handleFileChange(
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                            />
                            {editingDoc?.file_name && (
                                <p className="text-xs text-muted-foreground">
                                    Tersimpan: {editingDoc.file_name}
                                </p>
                            )}
                            {fileError && (
                                <p className="text-xs text-destructive">
                                    {fileError}
                                </p>
                            )}
                        </div>

                        <div className="space-y-1">
                            <Label>Keterangan</Label>
                            <textarea
                                className="flex min-h-18 w-full rounded-xl border border-input bg-background/85 px-3 py-2 text-sm shadow-xs transition-[color,box-shadow,border-color] placeholder:text-muted-foreground focus-visible:border-amber-500/60 focus-visible:ring-2 focus-visible:ring-amber-500/20 focus-visible:outline-none"
                                value={form.data.keterangan}
                                onChange={(e) =>
                                    form.setData('keterangan', e.target.value)
                                }
                            />
                        </div>

                        <div className="flex items-center space-x-2">
                            <Checkbox
                                id="chk-complete"
                                checked={form.data.is_complete_checked}
                                onCheckedChange={(c) =>
                                    form.setData(
                                        'is_complete_checked',
                                        Boolean(c),
                                    )
                                }
                            />
                            <Label
                                htmlFor="chk-complete"
                                className="cursor-pointer text-sm"
                            >
                                Sudah diperiksa kelengkapannya oleh Staf
                            </Label>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setModalOpen(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.processing || Boolean(fileError)}
                            >
                                {form.processing
                                    ? 'Menyimpan…'
                                    : 'Simpan Dokumen'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Pratinjau Dokumen */}
            <Dialog
                open={previewDoc !== null}
                onOpenChange={(open) => !open && setPreviewDoc(null)}
            >
                <DialogContent className="w-[95vw] sm:max-w-4xl">
                    <DialogHeader>
                        <DialogTitle>Pratinjau Dokumen</DialogTitle>
                    </DialogHeader>
                    {previewDoc && (
                        <div className="space-y-4 text-sm">
                            <dl className="grid grid-cols-3 gap-x-3 gap-y-2">
                                <dt className="text-muted-foreground">Nama</dt>
                                <dd className="col-span-2 font-medium">
                                    {previewDoc.nama}
                                </dd>
                                <dt className="text-muted-foreground">
                                    Kategori
                                </dt>
                                <dd className="col-span-2">
                                    {previewDoc.kategori}
                                </dd>
                                <dt className="text-muted-foreground">Nomor</dt>
                                <dd className="col-span-2">
                                    {previewDoc.nomor_dokumen || '-'}
                                </dd>
                                <dt className="text-muted-foreground">
                                    Tanggal
                                </dt>
                                <dd className="col-span-2">
                                    {formatDate(previewDoc.tanggal_dokumen)}
                                </dd>
                                <dt className="text-muted-foreground">Klien</dt>
                                <dd className="col-span-2">
                                    {previewDoc.client?.nama || '-'}
                                </dd>
                                <dt className="text-muted-foreground">
                                    Status
                                </dt>
                                <dd className="col-span-2">
                                    {previewDoc.is_verified
                                        ? `Terverifikasi oleh ${previewDoc.verifier?.name ?? 'Notaris'}`
                                        : previewDoc.is_complete_checked
                                          ? 'Lengkap (Menunggu Verifikasi Notaris)'
                                          : 'Belum Diperiksa'}
                                </dd>
                            </dl>
                            {previewDoc.file_path ? (
                                previewDoc.mime_type?.startsWith('image/') ? (
                                    <img
                                        src={
                                            documentsRoute.download(
                                                previewDoc.id,
                                            ).url
                                        }
                                        alt={previewDoc.nama}
                                        className="max-h-72 w-full rounded-lg border object-contain"
                                    />
                                ) : (
                                    <div className="rounded-lg border bg-muted/30 p-3 text-xs">
                                        Lampiran:{' '}
                                        <strong>{previewDoc.file_name}</strong>
                                    </div>
                                )
                            ) : (
                                <p className="text-xs text-muted-foreground">
                                    Tidak ada lampiran file.
                                </p>
                            )}
                            <DialogFooter>
                                <Button
                                    variant="outline"
                                    onClick={() => setPreviewDoc(null)}
                                >
                                    Tutup
                                </Button>
                                {previewDoc.file_path && (
                                    <Button asChild>
                                        <a
                                            href={
                                                documentsRoute.download(
                                                    previewDoc.id,
                                                    { query: { download: 1 } },
                                                ).url
                                            }
                                        >
                                            <Download className="mr-1.5 size-4" />{' '}
                                            Unduh Lampiran
                                        </a>
                                    </Button>
                                )}
                            </DialogFooter>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            <ConfirmNoteDialog
                open={deleteTarget !== null}
                onOpenChange={(open) => !open && setDeleteTarget(null)}
                title="Hapus Dokumen"
                description={`Yakin ingin menghapus dokumen "${deleteTarget?.nama}"?`}
                confirmLabel="Hapus Permanen"
                confirmVariant="destructive"
                showNote={false}
                processing={deleting}
                onConfirm={handleDelete}
            />
        </AppLayout>
    );
}
