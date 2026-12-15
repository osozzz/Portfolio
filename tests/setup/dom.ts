// Matchers de jest-dom y limpieza del DOM entre pruebas de componentes.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(cleanup);
