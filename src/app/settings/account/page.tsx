import { VStack } from '@astryxdesign/core/VStack';
import { AccountForm } from '@/components/settings/AccountForm';
import { PasswordForm } from '@/components/settings/PasswordForm';
import { UserManager } from '@/components/settings/UserManager';

export const dynamic = 'force-dynamic';

/** 账号设置页：当前账号用户名、密码修改与多用户管理 */
export default function AccountSettingsPage() {
  return (
    <VStack gap={6}>
      <AccountForm />
      <PasswordForm />
      <UserManager />
    </VStack>
  );
}