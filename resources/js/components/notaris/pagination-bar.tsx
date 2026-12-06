import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export interface PaginatedData<T> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    from: number | null;
    to: number | null;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
    links: PaginationLink[];
}

interface PaginationBarProps {
    data: PaginatedData<unknown>;
    perPage: number;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
    itemLabel?: string;
}

export function PaginationBar({
    data,
    perPage,
    onPageChange,
    onPerPageChange,
    itemLabel = 'data',
}: PaginationBarProps) {
    const from = data.from ?? 0;
    const to = data.to ?? 0;

    return (
        <div className="flex flex-col gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
                {data.total > 0
                    ? `Menampilkan ${from}–${to} dari ${data.total} ${itemLabel}`
                    : `Tidak ada ${itemLabel}`}
            </p>

            <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>Tampilkan</span>
                    <Select
                        value={String(perPage)}
                        onValueChange={(value) => onPerPageChange(Number(value))}
                    >
                        <SelectTrigger className="h-8 w-[72px] text-xs">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="25">25</SelectItem>
                            <SelectItem value="50">50</SelectItem>
                        </SelectContent>
                    </Select>
                    <span>per halaman</span>
                </div>

                <div className="flex items-center gap-1.5">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 px-2.5 text-xs"
                        disabled={data.current_page <= 1}
                        onClick={() => onPageChange(data.current_page - 1)}
                    >
                        <ChevronLeft className="mr-1 h-3.5 w-3.5" />
                        Sebelumnya
                    </Button>
                    <span className="px-2 text-xs font-medium text-foreground">
                        Hal {data.current_page} / {Math.max(1, data.last_page)}
                    </span>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 px-2.5 text-xs"
                        disabled={data.current_page >= data.last_page}
                        onClick={() => onPageChange(data.current_page + 1)}
                    >
                        Berikutnya
                        <ChevronRight className="ml-1 h-3.5 w-3.5" />
                    </Button>
                </div>
            </div>
        </div>
    );
}
