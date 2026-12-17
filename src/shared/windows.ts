// Electron derives the Windows notification shortcut from the executable's ProductName.
export function windowsProductName(name: string, packaged: boolean) {
  return packaged ? name : name + ' (Dev)';
}
