import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { Button } from "@/components/Button";
import { palettes, spacing, radii, typeScale, shadows } from "@/theme/tokens";
const mockTheme = { colors: palettes.light, spacing, radii, type: typeScale, shadows };
jest.mock("@/theme/ThemeProvider", () => ({ useTheme: () => mockTheme }));
it("executes the first tap even when native haptic feedback throws synchronously", () => {
  jest.spyOn(Haptics, "impactAsync").mockImplementationOnce(() => { throw new Error("Native haptics unavailable"); });
  const press = jest.fn();
  const screen = render(<Button label="Stop sleep" onPress={press} />);
  fireEvent.press(screen.getByRole("button"));
  expect(press).toHaveBeenCalledTimes(1);
  screen.unmount();
});
it("executes the first tap when an older haptics module returns no Promise", () => {
  jest.spyOn(Haptics, "impactAsync").mockReturnValueOnce(undefined as never);
  const press = jest.fn();
  const screen = render(<Button label="Save" onPress={press} />);
  fireEvent.press(screen.getByRole("button"));
  expect(press).toHaveBeenCalledTimes(1);
  screen.unmount();
});
