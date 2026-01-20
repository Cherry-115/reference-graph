import { FileReferenceRegistry } from '../FileReferenceRegistry';
import { GenericFileReferenceProvider } from './GenericFileReferenceProvider';
import { TypeScriptFileReferenceProvider } from './TypeScriptFileReferenceProvider';
import { VueFileReferenceProvider } from './VueFileReferenceProvider';

export function registerBuiltinProviders(): void {
    const registry = FileReferenceRegistry.getInstance();

    registry.register(new GenericFileReferenceProvider());
    registry.register(new TypeScriptFileReferenceProvider());
    registry.register(new VueFileReferenceProvider());
}

export { GenericFileReferenceProvider } from './GenericFileReferenceProvider';
export { TypeScriptFileReferenceProvider } from './TypeScriptFileReferenceProvider';
export { VueFileReferenceProvider } from './VueFileReferenceProvider';
