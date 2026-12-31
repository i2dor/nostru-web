export interface OwnName {
  pubkey: string;
  lightning?: string; // the wallet that gets what is sent to name@nostru.net
}

// Names of the site itself. They are reserved, so nobody can claim or release them, and they are not in the KV store.
export const OWN_NAMES: ReadonlyMap<string, OwnName> = new Map([
  ['admin', {
    pubkey: 'f06f5ead66e65a7d53370965a6ad3708a45e8a94733833b440d2ea4d46206678', // npub17ph4attxued865ehp9j6dtfhpzj9az55wvur8dzq6t4y633qveuqvn9wf7
    lightning: 'citadela@blink.sv',
  }],
  ['nostru', { // the public profile of Nostru
    pubkey: 'ef6038aef4a5cca6e7816497fbf639a1079645c8fa781c4b1fbe968cb99e93e7', // npub1aasr3th55hx2deupvjtlha3e5yrev3wglfupcjclh6tgewv7j0nsgvglre
    lightning: 'citadela@blink.sv',
  }],
]);
