<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

class ListQuery
{
    public static function perPage(Request $request): int
    {
        return (int) $request->query('per_page', 25) === 50 ? 50 : 25;
    }

    /**
     * @return array{tanggal: string, bulan: string, tahun: string}
     */
    public static function dateFilters(Request $request): array
    {
        $tanggal = trim((string) $request->query('tanggal', ''));
        if ($tanggal !== '' && ! preg_match('/^\d{4}-\d{2}-\d{2}$/', $tanggal)) {
            $tanggal = '';
        }

        $bulanRaw = trim((string) $request->query('bulan', ''));
        $bulanInt = ctype_digit($bulanRaw) ? (int) $bulanRaw : 0;
        $bulan = ($bulanInt >= 1 && $bulanInt <= 12) ? (string) $bulanInt : '';

        $tahunRaw = trim((string) $request->query('tahun', ''));
        $tahun = preg_match('/^\d{4}$/', $tahunRaw) ? $tahunRaw : '';

        return [
            'tanggal' => $tanggal,
            'bulan' => $bulan,
            'tahun' => $tahun,
        ];
    }

    /**
     * @param  array{tanggal: string, bulan: string, tahun: string}  $dateFilters
     */
    public static function hasDateFilter(array $dateFilters): bool
    {
        return $dateFilters['tanggal'] !== ''
            || $dateFilters['bulan'] !== ''
            || $dateFilters['tahun'] !== '';
    }

    /**
     * @template TModel of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<TModel>  $query
     * @param  array{tanggal: string, bulan: string, tahun: string}  $dateFilters
     * @return Builder<TModel>
     */
    public static function applyDateFilters(Builder $query, string $column, array $dateFilters): Builder
    {
        if ($dateFilters['tanggal'] !== '') {
            return $query->whereDate($column, $dateFilters['tanggal']);
        }

        if ($dateFilters['tahun'] !== '') {
            $query->whereYear($column, (int) $dateFilters['tahun']);
        }

        if ($dateFilters['bulan'] !== '') {
            $query->whereMonth($column, (int) $dateFilters['bulan']);
        }

        return $query;
    }
}
