// The house figure vocabulary, as SVG: a light outer box with a firm outline
// and a bold mono title, pastel lanes colored by data type, solid arrowheads.

import type { ReactNode } from "react";
import { BOX, INK, MUTE, TYPES, type TypeKey } from "../lib/colors";
import { MONO, SANS, type Box } from "./draw";

/** The outer box of a figure (`Data`, `recording.h5`, ...) and its title. */
export function OuterBox({
  box,
  title,
  note,
  size = 22,
  stroke = INK,
}: {
  box: Box;
  title: string;
  note?: ReactNode;
  size?: number;
  stroke?: string;
}) {
  return (
    <g>
      <rect
        x={box.x + 1}
        y={box.y + 1}
        width={box.w - 2}
        height={box.h - 2}
        rx={12}
        fill={BOX}
        stroke={stroke}
        strokeWidth={2}
      />
      <text
        x={box.x + 16}
        y={box.y + 14 + size * 0.78}
        fontFamily={MONO}
        fontSize={size}
        fontWeight={700}
        fill={INK}
      >
        {title}
        {note && (
          <tspan
            dx={12}
            fontFamily={SANS}
            fontSize={13}
            fontWeight={400}
            fill={MUTE}
          >
            {note}
          </tspan>
        )}
      </text>
    </g>
  );
}

/** A lane for one field, filled with its data type's pastel. */
export function LaneFrame({
  lane,
  type,
  fill,
  stroke = INK,
  width = 1.5,
}: {
  lane: Box;
  type?: TypeKey;
  fill?: string;
  stroke?: string;
  width?: number;
}) {
  return (
    <rect
      x={lane.x + width / 2}
      y={lane.y + width / 2}
      width={lane.w - width}
      height={lane.h - width}
      rx={6}
      fill={fill ?? (type ? TYPES[type].fill : "#fff")}
      stroke={stroke}
      strokeWidth={width}
      style={{ transition: "fill 300ms, stroke 300ms" }}
    />
  );
}

/** Bold field name, with its type beneath in the lane's darker hue. */
export function LaneLabel({
  x,
  y,
  name,
  type,
  typeName,
  extra,
  nameSize = 13,
  nameColor = INK,
  inline = false,
}: {
  x: number;
  y: number; // vertical center of the label block
  name: string;
  type: TypeKey;
  typeName: string;
  extra?: string;
  nameSize?: number;
  nameColor?: string;
  /** Type on the same line as the name (for short lanes). */
  inline?: boolean;
}) {
  if (inline) {
    return (
      <text
        x={x}
        y={y + 4.5}
        fontFamily={MONO}
        fontSize={nameSize}
        fontWeight={700}
        fill={nameColor}
      >
        {name}
        <tspan dx={8} fontSize={11} fontWeight={400} fill={TYPES[type].ink}>
          {typeName}
        </tspan>
      </text>
    );
  }
  return (
    <g style={{ transition: "fill 300ms" }}>
      <text
        x={x}
        y={y - 2}
        fontFamily={MONO}
        fontSize={nameSize}
        fontWeight={700}
        fill={nameColor}
      >
        {name}
        {extra && (
          <tspan fontSize={11} fontWeight={400} fill={MUTE} dx={7}>
            {extra}
          </tspan>
        )}
      </text>
      <text
        x={x}
        y={y + 12}
        fontFamily={MONO}
        fontSize={11}
        fill={TYPES[type].ink}
      >
        {typeName}
      </text>
    </g>
  );
}

export function Arrowhead({
  x,
  y,
  dir,
  color = INK,
  size = 9,
}: {
  x: number;
  y: number;
  dir: "right" | "down" | "left";
  color?: string;
  size?: number;
}) {
  const h = size / 2;
  const d =
    dir === "right"
      ? `M${x} ${y}l${-size} ${-h}v${size}z`
      : dir === "left"
        ? `M${x} ${y}l${size} ${-h}v${size}z`
        : `M${x} ${y}l${-h} ${-size}h${size}z`;
  return <path d={d} fill={color} />;
}
