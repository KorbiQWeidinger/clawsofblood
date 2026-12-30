// What every page knows about its Blood module. What a module exports itself is read from Blood, see scripts.sh.

/** The compiled module in base64, put into the page by its bundle.blood. */
declare const WASM: string;

/** An address in the module's memory where items of the array type `A` lie. */
type At<A> = number & { readonly at: A };

/** What the Blood runtime adds to every module. */
interface BloodModule {
  readonly memory: WebAssembly.Memory;
  __wasm_call_ctors?(): void;
  /** Returns 0 when there is no room. The address comes as a signed number: `>>> 0` makes it usable. */
  blood_alloc(bytes: number, align: number): number;
  /** Gives back what `blood_alloc` gave, with the same number of bytes. */
  blood_free(at: number, bytes: number): void;
}
