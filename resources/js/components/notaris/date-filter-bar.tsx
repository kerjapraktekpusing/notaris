import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export interface DateFilterValues {
    tanggal: string;
    bulan: string;
    tahun: string;
}

interface DateFilterBarProps {
    tanggal: string;
    bulan: string;
    tahun: string;
    onChange: (next: DateFilterValues) => void;
    onReset: () => void;
    showReset?: boolean;
}

const MONTHS = [
    { value: '1', label: 'Januari' },
    { value: '2', label: 'Februari' },
    { value: '3', label: 'Maret' },
    { value: '4', label: 'April' },
    { value: '5', label: 'Mei' },
    { value: '6', label: 'Juni' },
    { value: '7', label: 'Juli' },
    { value: '8', label: 'Agustus' },
    { value: '9', label: 'September' },
    { value: '10', label: 'Oktober' },
    { value: '11', label: 'November' },
    { value: '12', label: 'Desember' },
];

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: Math.max(5, CURRENT_YEAR - 2022) }, (_, i) =>
    String(CURRENT_YEAR - i),
);

export function DateFilterBar({
    tanggal,
    bulan,
    tahun,
    onChange,
    onReset,
    showReset,
}: DateFilterBarProps) {
    const hasDateValue = tanggal !== '' || bulan !== '' || tahun !== '';
    const canReset = showReset ?? hasDateValue;

    return (
        <div className="flex flex-wrap items-center gap-2">
            <Input
                type="date"
                aria-label="Filter tanggal"
                value={tanggal}
                onChange={(e) =>
                    onChange({
                        tanggal: e.target.value,
                        bulan: '',
                        tahun: '',
                    })
                }
                className="h-9 w-[155px] text-xs"
            />

            <Select
                value={bulan || 'semua'}
                onValueChange={(value) =>
                    onChange({
                        tanggal: '',
                        bulan: value === 'semua' ? '' : value,
                        tahun,
                    })
                }
            >
                <SelectTrigger className="h-9 w-[140px] text-xs">
                    <SelectValue placeholder="Semua Bulan" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="semua">Semua Bulan</SelectItem>
                    {MONTHS.map((m) => (
                        <SelectItem key={m.value} value={m.value}>
                            {m.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>

            <Select
                value={tahun || 'semua'}
                onValueChange={(value) =>
                    onChange({
                        tanggal: '',
                        bulan,
                        tahun: value === 'semua' ? '' : value,
                    })
                }
            >
                <SelectTrigger className="h-9 w-[130px] text-xs">
                    <SelectValue placeholder="Semua Tahun" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="semua">Semua Tahun</SelectItem>
                    {YEARS.map((y) => (
                        <SelectItem key={y} value={y}>
                            {y}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>

            {canReset && (
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onReset}
                    className="h-9 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Filter
                </Button>
            )}
        </div>
    );
}
