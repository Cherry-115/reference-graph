import { FileReferenceRegistry } from '../FileReferenceRegistry';
import { GenericFileReferenceProvider } from './GenericFileReferenceProvider';
import { TypeScriptFileReferenceProvider } from './TypeScriptFileReferenceProvider';

export function registerBuiltinProviders(): void {
    const registry = FileReferenceRegistry.getInstance();

    registry.register(new GenericFileReferenceProvider());
    registry.register(new TypeScriptFileReferenceProvider());
}

export { GenericFileReferenceProvider } from './GenericFileReferenceProvider';
export { TypeScriptFileReferenceProvider } from './TypeScriptFileReferenceProvider';
