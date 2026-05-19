import React from 'react';
import Svg, { Circle, Path, Ellipse } from 'react-native-svg';

export default function SodalaLogo({ size = 100 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 140">
      {/* Outer teal circle background */}
      <Circle cx="60" cy="55" r="50" fill="#4A8C8C" />

      {/* Speech bubble tail at bottom-left */}
      <Path
        d="M25,95 L15,125 L35,105 Z"
        fill="#4A8C8C"
      />

      {/* Coffee cup body */}
      <Path
        d="M42,40 L48,70 Q48,75 53,75 L67,75 Q72,75 72,70 L78,40 Q78,35 73,35 L47,35 Q42,35 42,40 Z"
        fill="none"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Cup handle */}
      <Path
        d="M78,48 Q90,48 90,58 Q90,68 78,68"
        fill="none"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Cup rim/lip */}
      <Ellipse cx="60" cy="35" rx="16" ry="4" fill="none" stroke="white" strokeWidth="2.5" />

      {/* Steam dots - 3 circles above cup */}
      <Circle cx="45" cy="25" r="3" fill="white" opacity="0.8" />
      <Circle cx="60" cy="20" r="3" fill="white" opacity="0.8" />
      <Circle cx="75" cy="25" r="3" fill="white" opacity="0.8" />
    </Svg>
  );
}
