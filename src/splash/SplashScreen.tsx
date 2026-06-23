import {
  Archivo_500Medium,
  Archivo_700Bold,
  Archivo_900Black,
  useFonts,
} from '@expo-google-fonts/archivo';
import { LinearGradient } from 'expo-linear-gradient';
import * as ExpoSplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { G, Polygon, Rect } from 'react-native-svg';
import { ACCENT_BAR_COLORS, HORIZON, splashColors, SPLASH_DURATION } from './splashColors';
import { STARS, TREES } from './splashData';
import { appear, Easing, lerp } from './splashEasing';

ExpoSplashScreen.preventAutoHideAsync().catch(() => undefined);

type SplashScreenProps = {
  onComplete: () => void;
};

export function SplashScreen({ onComplete }: SplashScreenProps) {
  const { width, height } = useWindowDimensions();
  const [t, setT] = useState(0);
  const completedRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const [fontsLoaded] = useFonts({
    Archivo_500Medium,
    Archivo_700Bold,
    Archivo_900Black,
  });

  const scaleX = width / 1080;
  const scaleY = height / 1920;
  const sx = useCallback((x: number) => x * scaleX, [scaleX]);
  const sy = useCallback((y: number) => y * scaleY, [scaleY]);

  useEffect(() => {
    if (!fontsLoaded) return;

    ExpoSplashScreen.hideAsync().catch(() => undefined);

    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = Math.min((now - start) / 1000, SPLASH_DURATION);
      setT(elapsed);

      if (elapsed >= SPLASH_DURATION && !completedRef.current) {
        completedRef.current = true;
        onComplete();
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [fontsLoaded, onComplete]);

  if (!fontsLoaded) {
    return <View style={styles.loadingFallback} />;
  }

  const cameraScale = 1 + 0.045 * appear(t, 0, 4.8, Easing.linear);
  const skyOpacity = appear(t, 0, 0.7);
  const starsBase = appear(t, 0.2, 0.9);
  const glowProgress = appear(t, 0.3, 1.3, Easing.easeOutCubic);
  const farY = (1 - appear(t, 0.4, 1.1, Easing.easeOutCubic)) * 90;
  const midY = (1 - appear(t, 0.6, 1.1, Easing.easeOutCubic)) * 70;
  const treeY = (1 - appear(t, 0.8, 1.0, Easing.easeOutCubic)) * 60;
  const farO = appear(t, 0.4, 0.8);
  const midO = appear(t, 0.6, 0.8);
  const treeO = appear(t, 0.8, 0.8);
  const mistO = appear(t, 1.0, 1.2);
  const mistDrift1 = Math.sin(t * 0.5) * 60;
  const mistDrift2 = Math.cos(t * 0.4 + 1) * 80;

  const planeStart = 1.0;
  const planeEnd = 3.1;
  const planeProgress = appear(t, planeStart, planeEnd - planeStart, Easing.easeInOutCubic);
  const planeX = lerp(150, 1190, planeProgress);
  const planeY = lerp(1470, 330, planeProgress);
  const planeAngle = (Math.atan2(330 - 1470, 1190 - 150) * 180) / Math.PI;
  let planeOpacity = appear(t, planeStart, 0.4);
  if (t > planeEnd - 0.5) planeOpacity *= 1 - appear(t, planeEnd - 0.5, 0.5);
  if (t < planeStart || t > planeEnd) planeOpacity = 0;
  const trailLen = lerp(20, 470, appear(t, planeStart, 0.9, Easing.easeOutCubic));

  const kickerOpacity = appear(t, 1.9, 0.5);
  const kickerY = (1 - kickerOpacity) * 18;
  const letters = ['P', 'D', 'X'];
  const loaderOpacity = appear(t, 3.3, 0.5);
  const taglineOpacity = appear(t, 3.0, 0.6);

  return (
    <View style={styles.root}>
      <View
        style={[
          styles.scene,
          {
            width,
            height,
            transform: [{ scale: cameraScale }],
          },
        ]}
      >
        <LinearGradient
          colors={[splashColors.skyTop, splashColors.skyMid, splashColors.skyLow, splashColors.ember]}
          locations={[0, 0.46, 0.74, 0.9]}
          style={[StyleSheet.absoluteFill, { opacity: skyOpacity }]}
        />

        <View
          style={[
            styles.glow,
            {
              top: sy(HORIZON) - sy(1120),
              width: sx(1500),
              height: sy(1500),
              marginLeft: -sx(750),
              opacity: glowProgress * 0.45,
              transform: [{ scale: 0.7 + 0.3 * glowProgress }],
            },
          ]}
        />

        {STARS.map((star, index) => {
          if (star.y > HORIZON - 120) return null;
          const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + star.p * 6.28));
          const fade = 1 - Math.max(0, (star.y - 760) / 380);
          const size = star.s * scaleX;
          return (
            <View
              key={index}
              style={{
                position: 'absolute',
                left: sx(star.x),
                top: sy(star.y),
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: splashColors.white,
                opacity: starsBase * twinkle * 0.9 * Math.max(0.2, fade),
              }}
            />
          );
        })}

        <Svg width={width} height={height} viewBox="0 0 1080 1920" style={StyleSheet.absoluteFill}>
          <G transform={`translate(0, ${farY})`} opacity={farO}>
            <Polygon
              fill={splashColors.hood}
              points="0,1240 150,1140 320,1185 470,1010 540,855 615,1010 770,1130 905,1065 1080,1170 1080,1920 0,1920"
            />
            <Polygon
              fill={splashColors.hoodSnow}
              opacity={0.92}
              points="505,920 540,855 576,920 560,912 548,930 532,930 520,912"
            />
            <Polygon
              fill={splashColors.hoodSnow}
              opacity={0.5}
              points="497,955 540,855 584,955 566,946 552,968 528,968 514,946"
            />
          </G>
          <G transform={`translate(0, ${midY})`} opacity={midO}>
            <Polygon
              fill={splashColors.midRange}
              points="0,1300 210,1215 430,1280 640,1190 840,1270 1080,1205 1080,1920 0,1920"
            />
          </G>
          <G transform={`translate(0, ${treeY})`} opacity={treeO}>
            <Rect x={0} y={HORIZON} width={1080} height={620} fill={splashColors.trees} />
            {TREES.map((tree, index) => (
              <Polygon
                key={index}
                fill={splashColors.trees}
                points={`${tree.x},${HORIZON - tree.h} ${tree.x - tree.w / 2},${HORIZON + 6} ${tree.x + tree.w / 2},${HORIZON + 6}`}
              />
            ))}
          </G>
        </Svg>

        <View style={[styles.mistLayer, { opacity: mistO * 0.45, left: sx(120 + mistDrift1), top: sy(1180), width: sx(560), height: sy(140) }]} />
        <View style={[styles.mistLayer, { opacity: mistO * 0.35, left: sx(540 + mistDrift2), top: sy(1240), width: sx(640), height: sy(130) }]} />
        <View style={[styles.mistLayer, { opacity: mistO * 0.4, left: sx(-40 - mistDrift1), top: sy(1290), width: sx(480), height: sy(120) }]} />

        <View
          style={{
            position: 'absolute',
            left: sx(planeX),
            top: sy(planeY),
            opacity: planeOpacity,
            transform: [{ rotate: `${planeAngle}deg` }],
          }}
        >
          <View
            style={{
              position: 'absolute',
              top: -sy(3.5),
              left: -sx(trailLen + 30),
              width: sx(trailLen),
              height: sy(7),
              borderRadius: sy(4),
              backgroundColor: 'rgba(255,255,255,0.7)',
              opacity: 0.85,
            }}
          />
          <Svg width={sx(74)} height={sy(42)} viewBox="0 0 74 42">
            <Polygon points="70,21 8,4 30,21" fill={splashColors.white} />
            <Polygon points="70,21 8,38 30,21" fill="#cdd4ea" />
            <Polygon points="30,21 8,4 8,38" fill="#aab3d6" opacity={0.7} />
          </Svg>
          <View
            style={{
              position: 'absolute',
              left: sx(24),
              top: -sy(7),
              width: sx(14),
              height: sy(14),
              borderRadius: sx(7),
              backgroundColor: 'rgba(255,255,255,0.9)',
            }}
          />
        </View>

        <View style={[styles.vignette, { width, height }]} />

        <View style={[styles.logoBlock, { top: sy(1380), paddingHorizontal: sx(20) }]}>
          <Text
            style={{
              fontFamily: 'Archivo_700Bold',
              fontSize: sx(58),
              letterSpacing: sx(36),
              color: splashColors.teal,
              textAlign: 'center',
              opacity: kickerOpacity,
              transform: [{ translateY: sy(kickerY) }],
            }}
          >
            FLY
          </Text>

          <View style={[styles.wordmarkRow, { marginTop: sy(18), gap: sx(4) }]}>
            {letters.map((letter, index) => {
              const start = 2.0 + index * 0.16;
              const letterProgress = appear(t, start, 0.55, Easing.easeOutBack);
              return (
                <View
                  key={letter}
                  style={{
                    opacity: Math.min(1, letterProgress * 1.4),
                    transform: [
                      { translateY: sy((1 - letterProgress) * 60) },
                      { scale: 0.6 + 0.4 * letterProgress },
                    ],
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Archivo_900Black',
                      fontSize: sx(340),
                      lineHeight: sx(340 * 0.92),
                      color: splashColors.white,
                      letterSpacing: -2,
                    }}
                  >
                    {letter}
                  </Text>
                </View>
              );
            })}
          </View>

          <View style={[styles.accentRow, { marginTop: sy(22), gap: sx(12) }]}>
            {ACCENT_BAR_COLORS.map((color, index) => {
              const barProgress = appear(t, 2.55 + index * 0.07, 0.45, Easing.easeOutCubic);
              return (
                <View
                  key={color}
                  style={{
                    width: sx(56 * barProgress),
                    height: sy(12),
                    borderRadius: sy(6),
                    backgroundColor: color,
                    opacity: barProgress,
                  }}
                />
              );
            })}
          </View>

          <Text
            style={{
              fontFamily: 'Archivo_500Medium',
              fontSize: sx(46),
              marginTop: sy(40),
              color: 'rgba(255,255,255,0.82)',
              textAlign: 'center',
              letterSpacing: 0.5,
              opacity: taglineOpacity,
              transform: [{ translateY: sy((1 - taglineOpacity) * 14) }],
            }}
          >
            Find your gate. Find your plate.
          </Text>
        </View>

        <View style={[styles.loaderRow, { top: sy(1812), opacity: loaderOpacity, gap: sx(20) }]}>
          {[splashColors.teal, splashColors.magenta, splashColors.purple].map((color, index) => {
            const pulse = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 4.2 - index * 0.7));
            const dotSize = sx(18);
            return (
              <View
                key={color}
                style={{
                  width: dotSize,
                  height: dotSize,
                  borderRadius: dotSize / 2,
                  backgroundColor: color,
                  opacity: pulse,
                  transform: [{ scale: 0.7 + 0.4 * pulse }],
                }}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: splashColors.skyTop,
    overflow: 'hidden',
  },
  loadingFallback: {
    flex: 1,
    backgroundColor: splashColors.skyTop,
  },
  scene: {
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    left: '50%',
    backgroundColor: splashColors.ember,
    borderRadius: 9999,
  },
  mistLayer: {
    position: 'absolute',
    borderRadius: 9999,
    backgroundColor: 'rgba(206,225,235,0.55)',
  },
  vignette: {
    position: 'absolute',
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  logoBlock: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  accentRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  loaderRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
