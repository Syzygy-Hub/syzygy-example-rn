import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LazyImageView, PrimaryButton, spacing } from 'syzygy-ui-rn';

import { Line } from '../parts';

import { startImageServer, stopImageServer } from './imageServer';
import type { Recorder } from './recorder';

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
  image: { width: 96, height: 96 },
});

/** One address that loads, one that fails and one that is refused. */
export function ImageDemo({ recorder }: { recorder: Recorder }): React.JSX.Element {
  const [images, setImages] = useState<[name: string, uri: string][]>([]);
  useEffect(() => stopImageServer, []);

  const load = async (): Promise<void> => {
    const base = await startImageServer();
    setImages([
      ['Loaded', `${base}/photo.png`],
      ['Failed', `${base}/missing.png`],
      ['Refused', 'file:///private/photo.png'],
    ]);
  };

  return (
    <View style={styles.stack}>
      <PrimaryButton title="Load the images" disabled={images.length > 0} onPress={load} />
      {images.map(([name, uri]) => (
        <View key={name}>
          <Line>{name}</Line>
          <LazyImageView
            uri={uri}
            accessibilityLabel={name}
            style={styles.image}
            logger={recorder.logger}
            analytics={recorder.analytics}
          />
        </View>
      ))}
    </View>
  );
}
