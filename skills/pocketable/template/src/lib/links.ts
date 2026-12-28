import * as Linking from 'expo-linking';
import * as Browser from 'expo-web-browser';
import { Platform, Share } from 'react-native';

import { safeUrl } from '@/content/reader';

/** Opens a page of the site in the in-app browser. Only http and https addresses are accepted. */
export async function openPage(address: string | null) {
  const url = safeUrl(address);
  if (!url) return;
  try {
    await Browser.openBrowserAsync(url);
  } catch {
    await Linking.openURL(url).catch(() => {});
  }
}

/** Hands an address to another app: phone, email or map. */
export async function openApp(address: string | null) {
  const url = safeUrl(address, undefined, ['https:', 'http:', 'mailto:', 'tel:']);
  if (url) await Linking.openURL(url).catch(() => {});
}

export const mapUrl = (address: string, known: string | null) =>
  known ?? (Platform.OS === 'ios' ? `https://maps.apple.com/?q=${encodeURIComponent(address)}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`);

export async function share(title: string, url: string) {
  try {
    await Share.share(Platform.OS === 'ios' ? { url, title } : { message: `${title}\n${url}`, title });
  } catch {
    // The person closed the sheet.
  }
}
