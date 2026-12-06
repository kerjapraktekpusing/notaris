import {
    AlertCircle,
    Download,
    ExternalLink,
    FileText,
    LoaderCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

export type FilePreviewPayload = {
    title: string;
    url: string;
    downloadUrl: string;
    mime: string | null;
};

export function openFilePreview(
    file: FilePreviewPayload,
    setPreviewFile: (next: FilePreviewPayload | null) => void,
) {
    if (file.mime === 'application/pdf') {
        window.open(file.url, '_blank', 'noopener,noreferrer');
        return;
    }

    setPreviewFile(file);
}

export function FilePreviewDialog({
    file,
    description = 'Pratinjau lampiran dokumen atau bukti pembayaran.',
    onClose,
}: {
    file: FilePreviewPayload | null;
    description?: string;
    onClose: () => void;
}) {
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState(false);

    const isImage = Boolean(file?.mime?.startsWith('image/'));
    const isPdf = Boolean(
        file && (file.mime === 'application/pdf' || !file.mime),
    );
    const canPreviewInline = isImage || isPdf;

    useEffect(() => {
        if (file && canPreviewInline) {
            setLoading(true);
            setLoadError(false);
        } else {
            setLoading(false);
            setLoadError(false);
        }
    }, [file, canPreviewInline]);

    return (
        <Dialog open={file !== null} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="w-[95vw] sm:max-w-4xl">
                <DialogHeader>
                    <DialogTitle>{file?.title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                {file && (
                    <div className="relative overflow-hidden rounded-xl border bg-muted/30 p-2">
                        {loading && !loadError && (
                            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-sm text-muted-foreground">
                                <LoaderCircle className="size-6 animate-spin text-amber-600" />
                                <span>Memuat pratinjau file…</span>
                            </div>
                        )}

                        {loadError ? (
                            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-sm text-muted-foreground">
                                <AlertCircle className="size-8 text-destructive" />
                                <span>
                                    File pratinjau gagal dimuat atau tidak
                                    ditemukan di penyimpanan.
                                </span>
                                <span className="text-xs">
                                    Gunakan tombol Unduh File di bawah untuk
                                    memeriksa berkas.
                                </span>
                            </div>
                        ) : isImage ? (
                            <img
                                src={file.url}
                                alt={file.title}
                                onLoad={() => setLoading(false)}
                                onError={() => {
                                    setLoading(false);
                                    setLoadError(true);
                                }}
                                className={`mx-auto max-h-[75vh] w-auto rounded-lg object-contain ${loading ? 'hidden' : 'block'}`}
                            />
                        ) : isPdf ? (
                            <iframe
                                src={file.url}
                                title={file.title}
                                onLoad={() => setLoading(false)}
                                onError={() => {
                                    setLoading(false);
                                    setLoadError(true);
                                }}
                                className={`h-[72vh] w-full rounded-lg border bg-white ${loading ? 'hidden' : 'block'}`}
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-sm text-muted-foreground">
                                <FileText className="size-8 text-amber-600" />
                                <span>
                                    Pratinjau langsung tidak tersedia untuk tipe
                                    file ini ({file.mime}).
                                </span>
                            </div>
                        )}
                    </div>
                )}
                <DialogFooter className="gap-2 sm:justify-between">
                    {file && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Button asChild variant="outline" size="sm">
                                <a href={file.downloadUrl} download>
                                    <Download className="mr-1.5 size-4" />
                                    Unduh File
                                </a>
                            </Button>
                            <Button asChild variant="outline" size="sm">
                                <a
                                    href={file.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <ExternalLink className="mr-1.5 size-4" />
                                    Buka di Tab Baru
                                </a>
                            </Button>
                        </div>
                    )}
                    <Button type="button" size="sm" onClick={onClose}>
                        Tutup
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
