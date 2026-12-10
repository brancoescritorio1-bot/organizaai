import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeChacaraUser,
  encodeChacaraUserPhone,
  extractChacaraPhoneMeta,
} from '../chacaraUserMetadata';

test('Decodifica corretamente [META:{...}] contendo arrays booleanos ([true], [true, false]) sem truncar no ] interno', () => {
  const encoded = encodeChacaraUserPhone('62999991111', {
    street: 'Rua 3',
    house_number: 'Casa 12',
    cpf: '123.456.789-00',
    energy_meter_statuses: [true, false],
    water_meter_statuses: [true],
  });

  const decoded = decodeChacaraUser({
    id: 1,
    name: 'Maria',
    phone: encoded,
  });

  assert.equal(decoded.phone, '62999991111');
  assert.equal(decoded.street, '3');
  assert.equal(decoded.house_number, '12');
  assert.equal(decoded.cpf, '123.456.789-00');
  assert.deepEqual(decoded.energy_meter_statuses, [true, false]);
  assert.deepEqual(decoded.water_meter_statuses, [true]);
});

test('Re-codificar telefone já com [META:{...}] não duplica nem corrompe metadados ou telefone', () => {
  const first = encodeChacaraUserPhone('(62) 99999-2222', {
    street: 'Alameda 5',
    house_number: 'Lote 8',
    cpf: '',
    energy_meter_statuses: [true],
    water_meter_statuses: [true, false],
  });

  const reencoded = encodeChacaraUserPhone(first, {
    street: '5',
    house_number: '9',
    cpf: '111.222.333-44',
    energy_meter_statuses: [false],
    water_meter_statuses: [true],
  });

  const decoded = decodeChacaraUser({ id: 2, phone: reencoded });
  assert.equal(decoded.phone, '(62) 99999-2222');
  assert.equal(decoded.house_number, '9');
  assert.equal(decoded.cpf, '111.222.333-44');
  assert.deepEqual(decoded.energy_meter_statuses, [false]);
  assert.deepEqual(decoded.water_meter_statuses, [true]);
});

test('Recupera telefone limpo mesmo se registro antigo tiver sobra truncada após re-codificação prévia', () => {
  const corruptedFromOldRegex =
    '[META:{"street":"2","house_number":"4","cpf":"","energy_meter_statuses":[true]}]\n,"water_meter_statuses":[true]}]\n62999993333';

  const { cleanPhone, meta } = extractChacaraPhoneMeta(corruptedFromOldRegex);
  assert.equal(cleanPhone, '62999993333');
  assert.equal(meta.street, '2');
  assert.equal(meta.house_number, '4');
});

test('Telefone simples sem [META:] permanece intacto', () => {
  const decoded = decodeChacaraUser({
    id: 3,
    phone: '62988887777',
    street: 'Rua 1',
    house_number: 'Casa 2',
  });
  assert.equal(decoded.phone, '62988887777');
  assert.equal(decoded.street, '1');
  assert.equal(decoded.house_number, '2');
});
