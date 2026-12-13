// Type definitions for @flatten-js/core (main entry)
// Project: https://github.com/alexbol99/flatten-js
// Definitions by: Alex Bol
//
// The main entry has named exports only (P3.7). Every declaration lives in compat.d.ts, the
// 1.x typings of @flatten-js/core/compat; this file re-exports the members the main entry
// exports at runtime, so both entries name the same classes. The default Flatten object and
// the lowercase factories (point(), segment()...) are typed in compat.d.ts only.
// Hand-written until P3.14 generates declarations with tsc.

import Flatten = require('./compat');

// Classes
export import Arc = Flatten.Arc;
export import Box = Flatten.Box;
export import Circle = Flatten.Circle;
export import Edge = Flatten.Edge;
export import Errors = Flatten.Errors;
export import Face = Flatten.Face;
export import Inversion = Flatten.Inversion;
export import Line = Flatten.Line;
export import Matrix = Flatten.Matrix;
export import Multiline = Flatten.Multiline;
export import PlanarSet = Flatten.PlanarSet;
export import Point = Flatten.Point;
export import Polygon = Flatten.Polygon;
export import Ray = Flatten.Ray;
export import Rect = Flatten.Rect;
export import Segment = Flatten.Segment;
export import Vector = Flatten.Vector;

// Namespaces
export import ORIENTATION = Flatten.ORIENTATION;
export import Utils = Flatten.Utils;
export import BooleanOperations = Flatten.BooleanOperations;
export import Relations = Flatten.Relations;

// Functions and constants
export import isWktString = Flatten.isWktString;
export import parseWKT = Flatten.parseWKT;
export import BOUNDARY = Flatten.BOUNDARY;
export import CCW = Flatten.CCW;
export import CONTAINS = Flatten.CONTAINS;
export import CW = Flatten.CW;
export import END_VERTEX = Flatten.END_VERTEX;
export import INSIDE = Flatten.INSIDE;
export import INTERLACE = Flatten.INTERLACE;
export import NOT_VERTEX = Flatten.NOT_VERTEX;
export import OUTSIDE = Flatten.OUTSIDE;
export import OVERLAP_OPPOSITE = Flatten.OVERLAP_OPPOSITE;
export import OVERLAP_SAME = Flatten.OVERLAP_SAME;
export import PIx2 = Flatten.PIx2;
export import START_VERTEX = Flatten.START_VERTEX;

// Types only: these names have no runtime export on the main entry
export type AffineMatrix3x3 = Flatten.AffineMatrix3x3;
export type AnyShape = Flatten.AnyShape;
export type CircularLinkedList = Flatten.CircularLinkedList;
export type Comparable = Flatten.Comparable;
export type ConstructorEdgeShape = Flatten.ConstructorEdgeShape;
export type DE9IM = Flatten.DE9IM;
export type DE9IM_element = Flatten.DE9IM_element;
export type DE9IM_matrix = Flatten.DE9IM_matrix;
export type EdgeOverlappingType = Flatten.EdgeOverlappingType;
export type EdgeRelationType = Flatten.EdgeRelationType;
export type Interval = Flatten.Interval;
export type LinkedList = Flatten.LinkedList;
export type LinkedListElement = Flatten.LinkedListElement;
export type LoopOfShapes = Flatten.LoopOfShapes;
export type MultiLoopOfShapes = Flatten.MultiLoopOfShapes;
export type MultilineEdge = Flatten.MultilineEdge;
export type MultilineEdgeShape = Flatten.MultilineEdgeShape;
export type MultilineShapes = Flatten.MultilineShapes;
export type NumericPair = Flatten.NumericPair;
export type PlanarSetEntry = Flatten.PlanarSetEntry;
export type PolygonEdge = Flatten.PolygonEdge;
export type RelationShape = Flatten.RelationShape;
export type SVGAttributes = Flatten.SVGAttributes;
export type Shape = Flatten.Shape;
export type Value = Flatten.Value;
