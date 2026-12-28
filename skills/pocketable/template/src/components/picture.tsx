import { Image, type ImageProps } from 'expo-image';
import { useState } from 'react';

import { pictures } from '@/content/pictures';
import { idOf } from '@/content/reader';
import { useTheme } from '@/lib/theme';

/** Pictures that came with the app are used first. Others are loaded once and kept on the phone. */
export const sourceOf = (url: string) => pictures[idOf(url)] ?? { uri: url };

type Props = Omit<ImageProps, 'source'> & { url: string | undefined; ratio?: number; label?: string };

export function Picture({ url, ratio = 1, label, style, ...rest }: Props) {
  const theme = useTheme();
  return (
    <Image
      source={url ? sourceOf(url) : null}
      contentFit="cover"
      transition={150}
      cachePolicy="disk"
      accessible={!!label}
      accessibilityLabel={label || undefined}
      {...rest}
      style={[{ width: '100%', aspectRatio: ratio, backgroundColor: theme.surface }, style]}
    />
  );
}

/** A picture inside an article, in its own proportions. */
export function Figure({ url, label }: { url: string; label: string }) {
  const [ratio, setRatio] = useState(1.5);
  return <Picture url={url} label={label} ratio={ratio} contentFit="contain" onLoad={(e) => e.source.height > 0 && setRatio(Math.max(0.6, e.source.width / e.source.height))} />;
}
