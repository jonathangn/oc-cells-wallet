/**
 * Fictional beneficiaries used by the simulated API.
 *
 * Names, banks and account numbers are made up. Banks are invented entities and
 * the numbers keep the reserved-looking prefix 9999, so none of them belongs to
 * a real person, bank or account.
 *
 * One beneficiary is blocked on purpose: the UI lists it like the others (the
 * person cannot know it is blocked) and the API rejects it with
 * `invalid-destination`, which lets the business error be exercised end to end.
 */

export const BENEFICIARIES = Object.freeze([
  Object.freeze({
    id: 'b-001',
    ownerId: 'p-001',
    name: 'Café La Esquina',
    bank: 'Banco Ficticio del Norte',
    accountNumber: '9999000077771001',
    blocked: false,
  }),
  Object.freeze({
    id: 'b-002',
    ownerId: 'p-001',
    name: 'María Rojas',
    bank: 'Cooperativa Imaginaria',
    accountNumber: '9999000088882002',
    blocked: false,
  }),
  Object.freeze({
    id: 'b-003',
    ownerId: 'p-001',
    name: 'Taller El Roble',
    bank: 'Banco Ficticio del Sur',
    accountNumber: '9999000099993003',
    blocked: true,
  }),
]);

/**
 * Returns the beneficiaries of a person.
 *
 * @param {string} ownerId
 * @returns {typeof BENEFICIARIES[number][]}
 */
export function beneficiariesOf(ownerId) {
  return BENEFICIARIES.filter((beneficiary) => beneficiary.ownerId === ownerId);
}

/**
 * Finds a beneficiary owned by a person.
 *
 * @param {string} id
 * @param {string} ownerId
 * @returns {typeof BENEFICIARIES[number]|null}
 */
export function findBeneficiary(id, ownerId) {
  return (
    BENEFICIARIES.find((beneficiary) => beneficiary.id === id && beneficiary.ownerId === ownerId) ??
    null
  );
}
