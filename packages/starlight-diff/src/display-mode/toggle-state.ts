export type ToggleState = 'on' | 'off';

export function getToggleState(value: string | null, defaultVisible: boolean): boolean {
	if (value === 'on') return true;
	if (value === 'off') return false;
	return defaultVisible;
}

export function readToggleState(
	storage: Pick<Storage, 'getItem'> | undefined,
	key: string,
	defaultVisible: boolean,
): boolean {
	try {
		return getToggleState(storage?.getItem(key) ?? null, defaultVisible);
	} catch {
		return defaultVisible;
	}
}

export function writeToggleState(
	storage: Pick<Storage, 'setItem'> | undefined,
	key: string,
	visible: boolean,
): boolean {
	try {
		storage?.setItem(key, visible ? 'on' : 'off');
		return storage !== undefined;
	} catch {
		return false;
	}
}

export function normalizedBase(base: string): string {
	const path = base.split('/').filter(Boolean).join('/');
	return path ? `/${path}/` : '/';
}

export function storageKeyForBase(base: string): string {
	return `starlight-diff:${normalizedBase(base)}:body-visible`;
}
