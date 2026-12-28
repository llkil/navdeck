export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  const { startLuckyAutoSync } = await import('@/services/lucky');
  const { startCalendarAutoUpdate } = await import('@/services/calendar');
  startLuckyAutoSync();
  startCalendarAutoUpdate();
}
