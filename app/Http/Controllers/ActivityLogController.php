<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Support\DatabaseSearch;
use App\Support\ListQuery;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ActivityLogController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $role = (string) $request->query('role', 'semua');
        if (! in_array($role, ['semua', 'notaris', 'staf'], true)) {
            $role = 'semua';
        }
        $dateFilters = ListQuery::dateFilters($request);
        $perPage = ListQuery::perPage($request);

        $logs = ActivityLog::query()
            ->select(['id', 'user_name', 'user_role', 'action', 'description', 'created_at'])
            ->when($role !== 'semua', fn ($q) => $q->where('user_role', $role))
            ->when($search !== '', function ($query) use ($search): void {
                $query->where(function ($q) use ($search): void {
                    DatabaseSearch::orWhereLikeAny($q, ['action', 'description', 'user_name'], $search);
                });
            })
            ->when(ListQuery::hasDateFilter($dateFilters), function ($query) use ($dateFilters): void {
                ListQuery::applyDateFilters($query, 'created_at', $dateFilters);
            })
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        return Inertia::render('activity-logs/index', [
            'logs' => $logs,
            'filters' => [
                'search' => $search,
                'role' => $role,
                ...$dateFilters,
                'per_page' => $perPage,
            ],
        ]);
    }
}
