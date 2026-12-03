/**
 * Minimal namespace-aware XML parser for the parts of an .xlsx package. It builds a small element tree, rejects DTDs (no entity
 * expansion) and, like XDocument.Load, drops whitespace-only text unless xml:space="preserve" is in scope.
 */

const XML_NAMESPACE = "http://www.w3.org/XML/1998/namespace";
const XMLNS_NAMESPACE = "http://www.w3.org/2000/xmlns/";
const NAME_PATTERN = /^[^\s<>/=!?"']+/;

export class XmlError extends Error {}

export interface XmlAttribute {
  ns: string;
  local: string;
  value: string;
}

export class XmlElement {
  readonly children: (XmlElement | string)[] = [];

  constructor(readonly ns: string, readonly local: string, readonly attributes: XmlAttribute[]) {}

  attribute(local: string, ns = ""): string | null {
	return this.attributes.find((attribute) => attribute.local === local && attribute.ns === ns)?.value ?? null;
  }

  element(ns: string, local: string): XmlElement | null {
	for (const child of this.children) {
	  if (child instanceof XmlElement && child.ns === ns && child.local === local) {
		return child;
	  }
	}

	return null;
  }

  elements(ns: string, local: string): XmlElement[] {
	return this.children.filter((child): child is XmlElement =>
	  child instanceof XmlElement && child.ns === ns && child.local === local
	);
  }

  /** Concatenated text of all descendants (XElement.Value). */
  get value(): string {
	let text = "";
	for (const child of this.children) {
	  text += typeof child === "string" ? child : child.value;
	}

	return text;
  }
}

interface OpenElement {
  element: XmlElement;
  qualifiedName: string;
  namespaces: Map<string, string>;
  preserveSpace: boolean;
}

/** Decodes the bytes (UTF-8 or UTF-16 with BOM) and parses the document; returns the root element. */
export function parseXmlBytes(bytes: Uint8Array): XmlElement {
  let text: string;
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
	text = new TextDecoder("utf-16le").decode(bytes.subarray(2));
  } else if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
	text = new TextDecoder("utf-16be").decode(bytes.subarray(2));
  } else {
	text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes);
  }

  return parseXml(text);
}

export function parseXml(input: string): XmlElement {
  const text = input.replace(/\r\n?/g, "\n");
  const rootNamespaces = new Map<string, string>([["xml", XML_NAMESPACE], ["", ""]]);
  const stack: OpenElement[] = [];
  let root: XmlElement | null = null;
  let position = 0;

  while (position < text.length) {
	const tagStart = text.indexOf("<", position);
	const textEnd = tagStart < 0 ? text.length : tagStart;
	if (textEnd > position) {
	  addText(stack, root, decodeEntities(text.substring(position, textEnd)), false);
	}

	if (tagStart < 0) {
	  break;
	}

	if (text.startsWith("<?", tagStart)) {
	  position = endOf(text, "?>", tagStart);
	} else if (text.startsWith("<!--", tagStart)) {
	  position = endOf(text, "-->", tagStart);
	} else if (text.startsWith("<![CDATA[", tagStart)) {
	  const end = endOf(text, "]]>", tagStart);
	  addText(stack, root, text.substring(tagStart + 9, end - 3), true);
	  position = end;
	} else if (text.startsWith("<!", tagStart)) {
	  throw new XmlError("DTDs are not allowed.");
	} else if (text.startsWith("</", tagStart)) {
	  const end = endOf(text, ">", tagStart);
	  const name = text.substring(tagStart + 2, end - 1).trim();
	  const open = stack.pop();
	  if (open === undefined || open.qualifiedName !== name) {
		throw new XmlError(`Unexpected end tag </${name}>.`);
	  }

	  position = end;
	} else {
	  const end = findTagEnd(text, tagStart);
	  const selfClosing = text[end - 2] === "/";
	  const body = text.substring(tagStart + 1, selfClosing ? end - 2 : end - 1);
	  const parent = stack.at(-1);
	  if (parent === undefined && root !== null) {
		throw new XmlError("Multiple root elements.");
	  }

	  const open = openElement(body, parent?.namespaces ?? rootNamespaces, parent?.preserveSpace ?? false);
	  if (parent === undefined) {
		root = open.element;
	  } else {
		parent.element.children.push(open.element);
	  }

	  if (!selfClosing) {
		stack.push(open);
	  }

	  position = end;
	}
  }

  if (root === null || stack.length > 0) {
	throw new XmlError("Incomplete document.");
  }

  return root;
}

function addText(stack: OpenElement[], root: XmlElement | null, value: string, isCData: boolean): void {
  const open = stack.at(-1);
  if (open === undefined) {
	if (value.trim().length > 0 || (root === null && isCData)) {
	  throw new XmlError("Text outside the root element.");
	}

	return;
  }

  if (!isCData && value.trim().length === 0 && !open.preserveSpace) {
	return;
  }

  open.element.children.push(value);
}

function openElement(body: string, parentNamespaces: Map<string, string>, parentPreserve: boolean): OpenElement {
  const nameMatch = NAME_PATTERN.exec(body);
  if (nameMatch === null) {
	throw new XmlError("Invalid tag.");
  }

  const qualifiedName = nameMatch[0];
  const rawAttributes = parseAttributes(body.substring(qualifiedName.length));
  let namespaces = parentNamespaces;
  for (const [name, value] of rawAttributes) {
	if (name === "xmlns" || name.startsWith("xmlns:")) {
	  if (namespaces === parentNamespaces) {
		namespaces = new Map(parentNamespaces);
	  }

	  namespaces.set(name === "xmlns" ? "" : name.substring(6), value);
	}
  }

  const attributes: XmlAttribute[] = [];
  let preserveSpace = parentPreserve;
  for (const [name, value] of rawAttributes) {
	if (name === "xmlns" || name.startsWith("xmlns:")) {
	  attributes.push({ ns: XMLNS_NAMESPACE, local: name === "xmlns" ? "xmlns" : name.substring(6), value });
	  continue;
	}

	const colon = name.indexOf(":");
	const ns = colon < 0 ? "" : resolve(namespaces, name.substring(0, colon));
	const local = colon < 0 ? name : name.substring(colon + 1);
	if (ns === XML_NAMESPACE && local === "space") {
	  preserveSpace = value === "preserve" ? true : value === "default" ? false : preserveSpace;
	}

	attributes.push({ ns, local, value });
  }

  const colon = qualifiedName.indexOf(":");
  const ns = resolve(namespaces, colon < 0 ? "" : qualifiedName.substring(0, colon));
  const element = new XmlElement(ns, colon < 0 ? qualifiedName : qualifiedName.substring(colon + 1), attributes);
  return { element, qualifiedName, namespaces, preserveSpace };
}

function parseAttributes(text: string): [string, string][] {
  const attributes: [string, string][] = [];
  const pattern = /\s*([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/y;
  let index = 0;
  while (index < text.length) {
	if (text.substring(index).trim().length === 0) {
	  break;
	}

	pattern.lastIndex = index;
	const match = pattern.exec(text);
	if (match === null) {
	  throw new XmlError("Invalid attribute.");
	}

	const raw = match[2] ?? match[3] ?? "";
	attributes.push([match[1], decodeEntities(raw.replace(/[\t\n]/g, " "))]);
	index = pattern.lastIndex;
  }

  return attributes;
}

function resolve(namespaces: Map<string, string>, prefix: string): string {
  const ns = namespaces.get(prefix);
  if (ns === undefined) {
	throw new XmlError(`Undeclared prefix ${prefix}.`);
  }

  return ns;
}

function findTagEnd(text: string, start: number): number {
  let quote: string | null = null;
  for (let index = start + 1; index < text.length; index++) {
	const character = text[index];
	if (quote !== null) {
	  if (character === quote) {
		quote = null;
	  }
	} else if (character === '"' || character === "'") {
	  quote = character;
	} else if (character === ">") {
	  return index + 1;
	} else if (character === "<") {
	  break;
	}
  }

  throw new XmlError("Unterminated tag.");
}

function endOf(text: string, terminator: string, start: number): number {
  const index = text.indexOf(terminator, start);
  if (index < 0) {
	throw new XmlError(`Missing ${terminator}.`);
  }

  return index + terminator.length;
}

const NAMED_ENTITIES: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };

function decodeEntities(text: string): string {
  if (!text.includes("&")) {
	return text;
  }

  return text.replace(/&([^;&\s]*);?/g, (match, name: string) => {
	if (!match.endsWith(";")) {
	  throw new XmlError("Invalid entity.");
	}

	if (name in NAMED_ENTITIES) {
	  return NAMED_ENTITIES[name];
	}

	const code = /^#x[0-9a-fA-F]+$/.test(name)
	  ? parseInt(name.substring(2), 16)
	  : /^#[0-9]+$/.test(name)
	  ? parseInt(name.substring(1), 10)
	  : NaN;
	if (Number.isNaN(code) || code > 0x10ffff) {
	  throw new XmlError(`Unknown entity &${name};.`);
	}

	return String.fromCodePoint(code);
  });
}
