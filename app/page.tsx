import { CloseLoopApp } from '@/components/close-loop-app';
import { LocaleProvider } from '@/components/locale-provider';

export default function Home() {
  return (
    <LocaleProvider initialLocale="en">
      <CloseLoopApp />
    </LocaleProvider>
  );
}
