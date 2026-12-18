'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { UserRole } from '@/modules/auth/types';

export interface NavItemDefinition {
  href: string;
  label: string;
  icon: string;
}

const ROLE_NAV_ITEMS: Record<UserRole, NavItemDefinition[]> = {
  mahasiswa: [
    { href: '/mahasiswa/dashboard', label: 'Dashboard', icon: 'bi-speedometer2' },
    { href: '/mahasiswa/tasks', label: 'Daftar Tugas', icon: 'bi-list-task' },
    { href: '/mahasiswa/study-activities', label: 'Aktivitas Belajar', icon: 'bi-book' },
    { href: '/mahasiswa/study-planner', label: 'Planner & Pakar', icon: 'bi-calendar-check' },
    { href: '/mahasiswa/courses', label: 'Mata Kuliah', icon: 'bi-journals' },
  ],
  guru_dosen: [
    { href: '/guru-dosen/dashboard', label: 'Dashboard', icon: 'bi-speedometer2' },
    { href: '/guru-dosen/courses', label: 'Mata Kuliah Saya', icon: 'bi-journals' },
    { href: '/guru-dosen/academic-tasks', label: 'Tugas Akademik', icon: 'bi-clipboard-check' },
  ],
  admin: [
    { href: '/admin/dashboard', label: 'Dashboard', icon: 'bi-speedometer2' },
    { href: '/admin/students', label: 'Mahasiswa', icon: 'bi-people' },
    { href: '/admin/lecturers', label: 'Guru / Dosen', icon: 'bi-person-badge' },
    { href: '/admin/courses', label: 'Mata Kuliah', icon: 'bi-journals' },
    { href: '/admin/enrollments', label: 'Enrollment', icon: 'bi-card-checklist' },
    { href: '/admin/academic-monitoring', label: 'Monitoring Akademik', icon: 'bi-graph-up' },
  ],
};

const SHARED_NAV_ITEMS: NavItemDefinition[] = [
  { href: '/notifications', label: 'Notifikasi', icon: 'bi-bell' },
  { href: '/account', label: 'Akun & Keamanan', icon: 'bi-person-gear' },
];

export interface SidebarNavProps {
  role: UserRole;
  onNavigate?: () => void;
}

export function SidebarNav({ role, onNavigate }: SidebarNavProps) {
  const pathname = usePathname() ?? '';
  const roleItems = ROLE_NAV_ITEMS[role];

  const renderLink = (item: NavItemDefinition) => {
    const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <li className="nav-item" key={item.href}>
        <Link
          href={item.href}
          className={`nav-link d-flex align-items-center gap-2${isActive ? ' active' : ''}`}
          aria-current={isActive ? 'page' : undefined}
          onClick={onNavigate}
        >
          <i className={`bi ${item.icon}`} aria-hidden="true" />
          <span>{item.label}</span>
        </Link>
      </li>
    );
  };

  return (
    <nav aria-label="Navigasi utama" className="d-flex flex-column gap-3">
      <div>
        <div className="nav-heading px-2 mb-1">Menu Utama</div>
        <ul className="nav flex-column gap-1">{roleItems.map(renderLink)}</ul>
      </div>
      <div>
        <div className="nav-heading px-2 mb-1">Umum</div>
        <ul className="nav flex-column gap-1">{SHARED_NAV_ITEMS.map(renderLink)}</ul>
      </div>
    </nav>
  );
}

