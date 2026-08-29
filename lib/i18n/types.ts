export const supportedLocales = ['en', 'zh-CN'] as const;

export type Locale = (typeof supportedLocales)[number];

export const defaultLocale: Locale = 'en';

export type MessageParameters = Record<string, string | number>;
