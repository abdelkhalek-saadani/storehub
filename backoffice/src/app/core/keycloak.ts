import Keycloak from 'keycloak-js';

export let keycloak: Keycloak;

export function initKeycloak(kcUrl: string) {
  keycloak = new Keycloak({
    url: kcUrl,
    realm: 'storehub',
    clientId: 'admin-backoffice',
  });
  return keycloak.init({
    onLoad: 'check-sso',
    silentCheckSsoRedirectUri: location.origin + '/silent-check-sso.html',
  });
}

export function hasAnyRole(roles: string[]): boolean {
  const userRoles = keycloak.tokenParsed?.realm_access?.roles ?? [];
  return roles.some(r => userRoles.includes(r));
}
