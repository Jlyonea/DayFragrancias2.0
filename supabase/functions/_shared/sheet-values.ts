/** Converts the free-text cells typed in the spreadsheet into catalog values (port of SheetValueParser.cs). */
import { distinctIgnoreCase, normalize } from "./profile.ts";
import type { Gender } from "./records.ts";

const LIST_SEPARATORS = /[,;\n]/;
const YES_VALUES = new Set(["sim", "s", "x", "1", "true", "yes", "verdadeiro"]);
const DECIMAL_PATTERN = /^(-)?(\d+(?:\.\d*)?|\.\d+)(-)?$/;

/** Splits by ",", ";" and line breaks, trimming and dropping empty and repeated (ignoring case) items. */
export function parseList(value: string | null | undefined): string[] {
  if (value == null || value.trim().length === 0) {
	return [];
  }

  return distinctIgnoreCase(value.split(LIST_SEPARATORS).map((item) => item.trim()).filter((item) => item.length > 0));
}

/** Blank cells use the default; "sim", "s", "x", "1", "true", "yes" and "verdadeiro" mean yes. */
export function parseYesNo(value: string | null | undefined, defaultValue: boolean): boolean {
  const text = normalize(value);
  return text === "" ? defaultValue : YES_VALUES.has(text);
}

export function parseGender(value: string | null | undefined): Gender | null {
  switch (normalize(value)) {
	case "masculino":
	case "m":
	case "male":
	case "homem":
	  return "Male";
	case "feminino":
	case "f":
	case "female":
	case "mulher":
	  return "Female";
	case "unissex":
	case "unisex":
	case "u":
	  return "Unisex";
	default:
	  return null;
  }
}

/**
 * Accepts "R$ 1.299,90", "289,90", "289.90" and plain numbers. Returns the canonical decimal text ("1299.90", "-5"),
 * or null when the value is not a number. Kept as text so rounding is exact.
 */
export function parseDecimalText(value: string | null | undefined): string | null {
  let text = "";
  for (const character of value ?? "") {
	if ((character >= "0" && character <= "9") || character === "," || character === "." || character === "-") {
	  text += character;
	}
  }

  if (text.length === 0) {
	return null;
  }

  const lastComma = text.lastIndexOf(",");
  const lastDot = text.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
	const decimalSeparator = lastComma > lastDot ? "," : ".";
	const groupSeparator = decimalSeparator === "," ? "." : ",";
	text = text.replaceAll(groupSeparator, "").replaceAll(decimalSeparator, ".");
  } else if (lastComma >= 0) {
	text = count(text, ",") > 1 ? text.replaceAll(",", "") : text.replaceAll(",", ".");
  } else if (lastDot >= 0 && (count(text, ".") > 1 || text.length - lastDot - 1 === 3)) {
	text = text.replaceAll(".", "");
  }

  const match = DECIMAL_PATTERN.exec(text);
  if (match === null || (match[1] !== undefined && match[3] !== undefined)) {
	return null;
  }

  const negative = match[1] !== undefined || match[3] !== undefined;
  let digits = match[2];
  if (digits.startsWith(".")) {
	digits = "0" + digits;
  }

  if (digits.endsWith(".")) {
	digits = digits.slice(0, -1);
  }

  return negative ? "-" + digits : digits;
}

export function tryParseDecimal(value: string | null | undefined): number | null {
  const text = parseDecimalText(value);
  return text === null ? null : Number(text);
}

/** Whole numbers only ("2,0" is 2, "1.000" is 1000, "1,5" is invalid), within the 32-bit range. */
export function tryParseInt(value: string | null | undefined): number | null {
  const text = parseDecimalText(value);
  if (text === null) {
	return null;
  }

  const [integerPart, fraction = ""] = text.split(".");
  if (/[1-9]/.test(fraction)) {
	return null;
  }

  const number = Number(integerPart);
  return number > 2147483647 || number < -2147483648 ? null : number + 0;
}

/** Rounds the canonical decimal text to 2 places, half to even (like decimal.Round). */
export function roundMoney(text: string): number {
  const negative = text.startsWith("-");
  const [integerPart, fraction = ""] = (negative ? text.substring(1) : text).split(".");
  const kept = (fraction + "00").substring(0, 2);
  const rest = fraction.substring(2);
  let cents = BigInt(integerPart + kept);
  if (rest.length > 0) {
	const first = rest[0];
	const tail = /[1-9]/.test(rest.substring(1));
	if (first > "5" || (first === "5" && (tail || cents % 2n === 1n))) {
	  cents += 1n;
	}
  }

  const result = Number(cents) / 100;
  return negative && result !== 0 ? -result : result;
}

function count(text: string, character: string): number {
  return text.split(character).length - 1;
}
