'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { UserRole } from '@/modules/auth/types';

interface BottomNavItem {
  href: string;
  matchPrefixes?: string[];
  label: string;
  icon: string;
  activeIcon: string;
}

const BOTTOM_NAV_BY_ROLE: Record<UserRole, BottomNavItem[]> = {
  mahasiswa: [
    {
      href: '/mahasiswa/dashboard',
      label: 'Beranda',
      icon: 'bi-house-door',
      activeIcon: 'bi-house-door-fill',
    },
    {
      href: '/mahasiswa/tasks',
      matchPrefixes: ['/mahasiswa/tasks', '/mahasiswa/academic-tasks', '/mahasiswa/task-history'],
      label: 'Tugas',
      icon: 'bi-check2-square',
      activeIcon: 'bi-check2-square',
    },
    {
      href: '/mahasiswa/study-planner',
      matchPrefixes: [
        '/mahasiswa/study-planner',
        '/mahasiswa/study-activities',
        '/mahasiswa/study-history',
      ],
      label: 'Planner',
      icon: 'bi-calendar-check',
      activeIcon: 'bi-calendar-check-fill',
    },
    {
      href: '/account',
      matchPrefixes: ['/account', '/mahasiswa/courses', '/notifications'],
      label: 'Akun',
      icon: 'bi-person-circle',
      activeIcon: 'bi-person-fill',
    },
  ],
  guru_dosen: [
    {
      href: '/guru-dosen/dashboard',
      label: 'Beranda',
      icon: 'bi-house-door',
      activeIcon: 'bi-house-door-fill',
    },
    {
      href: '/guru-dosen/courses',
      label: 'Mata Kuliah',
      icon: 'bi-journals',
      activeIcon: 'bi-journals',
    },
    {
      href: '/guru-dosen/academic-tasks',
      label: 'Tugas',
      icon: 'bi-clipboard-check',
      activeIcon: 'bi-clipboard-check-fill',
    },
    {
      href: '/account',
      matchPrefixes: ['/account', '/notifications'],
      label: 'Akun',
      icon: 'bi-person-circle',
      activeIcon: 'bi-person-fill',
    },
  ],
  admin: [
    {
      href: '/admin/dashboard',
      label: 'Beranda',
      icon: 'bi-house-door',
      activeIcon: 'bi-house-door-fill',
    },
    {
      href: '/admin/students',
      matchPrefixes: ['/admin/students', '/admin/lecturers'],
      label: 'Akun',
      icon: 'bi-people',
      activeIcon: 'bi-people-fill',
    },
    {
      href: '/admin/enrollments',
      matchPrefixes: ['/admin/enrollments', '/admin/courses'],
      label: 'KRS & MK',
      icon: 'bi-card-checklist',
      activeIcon: 'bi-card-checklist',
    },
    {
      href: '/admin/academic-monitoring',
      label: 'Monitor',
      icon: 'bi-graph-up',
      activeIcon: 'bi-graph-up',
    },
  ],
};

export function MobileBottomNav({ role }: { role: UserRole }) {
  const pathname = usePathname() ?? '';
  const items = BOTTOM_NAV_BY_ROLE[role];

  return (
    <nav aria-label="Navigasi bawah mobile" className="app-bottom-nav d-lg-none">
      <ul className="app-bottom-nav-list list-unstyled mb-0">
        {items.map((item) => {
          const prefixes = item.matchPrefixes ?? [item.href];
          const isActive = prefixes.some(
            (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
          );
          return (
            <li key={item.href} className="app-bottom-nav-item">
              <Link
                href={item.href}
                className={`app-bottom-nav-link${isActive ? ' active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="app-bottom-nav-pill" aria-hidden="true">
                  <i className={`bi ${isActive ? item.activeIcon : item.icon}`} />
                </span>
                <span className="app-bottom-nav-label">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
