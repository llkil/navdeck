import {
  Blocks,
  FolderTree,
  Image as ImageIcon,
  Layers,
  Network,
  Palette,
  Search,
  Settings,
  UserRound,
} from 'lucide-react';

export interface SettingsNavItem {
  href: string;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}

export const SETTINGS_NAV_ITEMS: SettingsNavItem[] = [
  {
    href: '/settings/general',
    label: '通用',
    icon: Settings,
  },
  {
    href: '/settings/appearance',
    label: '外观',
    icon: Palette,
  },
  {
    href: '/settings/search',
    label: '搜索',
    icon: Search,
  },
  {
    href: '/settings/categories',
    label: '分类',
    icon: FolderTree,
  },
  {
    href: '/settings/pages',
    label: '页面',
    icon: Layers,
  },
  {
    href: '/settings/assets',
    label: '素材',
    icon: ImageIcon,
  },
  {
    href: '/settings/integrations',
    label: '同步',
    icon: Blocks,
  },
  {
    href: '/settings/ports',
    label: '端口',
    icon: Network,
  },
  {
    href: '/settings/account',
    label: '账号',
    icon: UserRound,
  },
];

export function getActiveSettingsNavItem(pathname: string) {
  return SETTINGS_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
}
