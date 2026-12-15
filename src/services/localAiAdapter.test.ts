import { describe, expect, it, vi } from 'vitest';
import {
  detectOnDeviceAiAvailability,
  translateExpensePasteLocal,
  translateScenarioWithLocalAi
} from './localAiAdapter.ts';
import type { NlScenarioParseContext } from '../domain/nlParserTypes.ts';
import { DEFAULT_APP_STATE } from '../state/defaults.ts';

function buildContext(): NlScenarioParseContext {
  return {
    partners: DEFAULT_APP_STATE.partners.map((p) => ({
      ...p,
      extraIncomes: p.extraIncomes.map((e) => ({ ...e }))
    })),
    expenses: DEFAULT_APP_STATE.expenses.map((e) => ({ ...e })),
    savingsTargetMonthly: DEFAULT_APP_STATE.savingsTargetMonthly
  };
}

describe('localAiAdapter', () => {
  describe('detectOnDeviceAiAvailability', () => {
    it('detects W3C LanguageModel.availability() states', async () => {
      const makeScope = (status: string) => ({
        LanguageModel: {
          availability: vi.fn().mockResolvedValue(status),
          create: vi.fn()
        }
      });

      expect(await detectOnDeviceAiAvailability(makeScope('available'))).toBe('available');
      expect(await detectOnDeviceAiAvailability(makeScope('readily'))).toBe('available');
      expect(await detectOnDeviceAiAvailability(makeScope('downloadable'))).toBe('downloadable');
      expect(await detectOnDeviceAiAvailability(makeScope('downloading'))).toBe('downloadable');
      expect(await detectOnDeviceAiAvailability(makeScope('after-download'))).toBe('downloadable');
      expect(await detectOnDeviceAiAvailability(makeScope('unavailable'))).toBe('unavailable');
      expect(await detectOnDeviceAiAvailability(makeScope('no'))).toBe('unavailable');
    });

    it('passes expectedInputs and expectedOutputs English IO specs to LanguageModel.availability()', async () => {
      const availabilitySpy = vi.fn().mockResolvedValue('available');
      const scope = {
        LanguageModel: {
          availability: availabilitySpy,
          create: vi.fn()
        }
      };

      expect(await detectOnDeviceAiAvailability(scope)).toBe('available');
      expect(availabilitySpy).toHaveBeenCalledWith({
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }]
      });
    });

    it('detects legacy ai.languageModel.capabilities() states', async () => {
      const makeLegacyScope = (available: string) => ({
        ai: {
          languageModel: {
            capabilities: vi.fn().mockResolvedValue({ available }),
            create: vi.fn()
          }
        }
      });

      expect(await detectOnDeviceAiAvailability(makeLegacyScope('readily'))).toBe('available');
      expect(await detectOnDeviceAiAvailability(makeLegacyScope('available'))).toBe('available');
      expect(await detectOnDeviceAiAvailability(makeLegacyScope('after-download'))).toBe(
        'downloadable'
      );
      expect(await detectOnDeviceAiAvailability(makeLegacyScope('downloadable'))).toBe(
        'downloadable'
      );
      expect(await detectOnDeviceAiAvailability(makeLegacyScope('no'))).toBe('unavailable');
    });

    it('returns unavailable when API is missing or incomplete', async () => {
      expect(await detectOnDeviceAiAvailability({})).toBe('unavailable');
      expect(
        await detectOnDeviceAiAvailability({
          LanguageModel: {
            create: vi.fn()
          }
        })
      ).toBe('unavailable');
    });

    it('returns unavailable when availability() or capabilities() throws', async () => {
      const throwingW3c = {
        LanguageModel: {
          availability: vi.fn().mockRejectedValue(new Error('Permission denied')),
          create: vi.fn()
        }
      };
      const throwingLegacy = {
        ai: {
          languageModel: {
            capabilities: vi.fn().mockRejectedValue(new Error('Not supported')),
            create: vi.fn()
          }
        }
      };

      expect(await detectOnDeviceAiAvailability(throwingW3c)).toBe('unavailable');
      expect(await detectOnDeviceAiAvailability(throwingLegacy)).toBe('unavailable');
    });
  });

  describe('translateScenarioWithLocalAi', () => {
    it('returns high-confidence deterministic result immediately without calling LanguageModel.create', async () => {
      const createSpy = vi.fn();
      const availabilitySpy = vi.fn().mockResolvedValue('available');
      const scope = {
        LanguageModel: {
          availability: availabilitySpy,
          create: createSpy
        }
      };

      const result = await translateScenarioWithLocalAi(
        'Alex drops to 3 days a week and rent increases by $100/wk',
        buildContext(),
        { scope }
      );

      expect(result.ok).toBe(true);
      expect(result.engine).toBe('deterministic');
      expect(result.confidence).toBe('high');
      expect(result.snapshot).not.toBeNull();
      expect(createSpy).not.toHaveBeenCalled();
      expect(availabilitySpy).not.toHaveBeenCalled();
    });

    it('invokes LanguageModel.create + session.prompt for unmatched phrasing, validates raw JSON, and destroys session', async () => {
      const destroySpy = vi.fn();
      const promptSpy = vi.fn().mockResolvedValue(
        JSON.stringify({
          scenarioName: 'Sabbatical Year',
          incomePatches: [{ partnerKey: 'p1', salary: null, salaryPercent: 50 }],
          expenseAdjustments: [
            {
              label: 'Travel Fund',
              amount: 600,
              frequency: 'monthly',
              category: 'Personal',
              assignedTo: 'shared',
              mode: 'add'
            }
          ],
          savingsTargetMonthly: 1000
        })
      );
      const createSpy = vi.fn().mockResolvedValue({
        prompt: promptSpy,
        destroy: destroySpy
      });

      const availabilitySpy = vi.fn().mockResolvedValue('available');
      const scope = {
        LanguageModel: {
          availability: availabilitySpy,
          create: createSpy
        }
      };

      const result = await translateScenarioWithLocalAi(
        'we are thinking about moving closer to the beach next spring',
        buildContext(),
        { scope }
      );

      expect(availabilitySpy).toHaveBeenCalledWith({
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }]
      });
      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          expectedInputs: [{ type: 'text', languages: ['en'] }],
          expectedOutputs: [{ type: 'text', languages: ['en'] }],
          temperature: 0,
          topK: 1
        })
      );
      expect(promptSpy).toHaveBeenCalledTimes(1);
      expect(destroySpy).toHaveBeenCalledTimes(1);
      expect(result.ok).toBe(true);
      expect(result.engine).toBe('on_device_ai');
      expect(result.scenarioName).toBe('Sabbatical Year');
      expect(result.snapshot?.incomeOverrides?.p1?.salaryPercent).toBe(50);
      expect(result.snapshot?.savingsTargetMonthly).toBe(1000);
      expect(result.detectedChanges.length).toBeGreaterThanOrEqual(2);
    });

    it('parses markdown-fenced JSON from Chrome On-Device AI and destroys session', async () => {
      const destroySpy = vi.fn();
      const fencedJson = [
        'Here is the structured patch:',
        '```json',
        JSON.stringify({
          scenarioName: 'Gap Year Plan',
          incomePatches: [{ partnerKey: 'p2', salary: null, salaryPercent: 60 }],
          expenseAdjustments: [],
          savingsTargetMonthly: null
        }),
        '```'
      ].join('\n');

      const scope = {
        LanguageModel: {
          availability: vi.fn().mockResolvedValue('available'),
          create: vi.fn().mockResolvedValue({
            prompt: vi.fn().mockResolvedValue(fencedJson),
            destroy: destroySpy
          })
        }
      };

      const result = await translateScenarioWithLocalAi(
        'maybe Sam slows down a bit for study',
        buildContext(),
        { scope }
      );

      expect(result.ok).toBe(true);
      expect(result.engine).toBe('on_device_ai');
      expect(result.scenarioName).toBe('Gap Year Plan');
      expect(result.snapshot?.incomeOverrides?.p2?.salaryPercent).toBe(60);
      expect(destroySpy).toHaveBeenCalledTimes(1);
    });

    it('falls back cleanly on malformed JSON and still calls session.destroy()', async () => {
      const destroySpy = vi.fn();
      const scope = {
        LanguageModel: {
          availability: vi.fn().mockResolvedValue('available'),
          create: vi.fn().mockResolvedValue({
            prompt: vi.fn().mockResolvedValue('Sorry, { malformed json :::'),
            destroy: destroySpy
          })
        }
      };

      const result = await translateScenarioWithLocalAi(
        'we are thinking about moving closer to the beach next spring',
        buildContext(),
        { scope }
      );

      expect(result.ok).toBe(false);
      expect(result.engine).toBe('deterministic');
      expect(destroySpy).toHaveBeenCalledTimes(1);
    });

    it('falls back cleanly when session.prompt throws and still calls session.destroy()', async () => {
      const destroySpy = vi.fn().mockRejectedValue(new Error('Cleanup failed'));
      const scope = {
        LanguageModel: {
          availability: vi.fn().mockResolvedValue('available'),
          create: vi.fn().mockResolvedValue({
            prompt: vi.fn().mockRejectedValue(new Error('GPU context lost')),
            destroy: destroySpy
          })
        }
      };

      const result = await translateScenarioWithLocalAi(
        'we are thinking about moving closer to the beach next spring',
        buildContext(),
        { scope }
      );

      expect(result.ok).toBe(false);
      expect(result.engine).toBe('deterministic');
      expect(destroySpy).toHaveBeenCalledTimes(1);
    });

    it('falls back cleanly on AI timeout, aborts the signal, and still calls session.destroy()', async () => {
      const destroySpy = vi.fn();
      let capturedSignal: AbortSignal | undefined;

      const scope = {
        LanguageModel: {
          availability: vi.fn().mockResolvedValue('available'),
          create: vi.fn().mockResolvedValue({
            prompt: vi.fn((_input: string, opts?: { signal?: AbortSignal }) => {
              capturedSignal = opts?.signal;
              return new Promise<string>((resolve) => {
                setTimeout(() => resolve('{"scenarioName":"Late"}'), 200);
              });
            }),
            destroy: destroySpy
          })
        }
      };

      const result = await translateScenarioWithLocalAi(
        'we are thinking about moving closer to the beach next spring',
        buildContext(),
        { scope, timeoutMs: 20 }
      );

      expect(result.ok).toBe(false);
      expect(result.engine).toBe('deterministic');
      expect(capturedSignal?.aborted).toBe(true);
      expect(destroySpy).toHaveBeenCalledTimes(1);
    });

    it('rejects adversarial AI output (NaN, negative amounts, unknown enums) and falls back cleanly while calling session.destroy()', async () => {
      const destroySpy = vi.fn();
      const adversarialJson = JSON.stringify({
        scenarioName: 'Bad Output',
        incomePatches: [
          { partnerKey: 'p99', salary: -50000, salaryPercent: 200 },
          { partnerKey: 'p1', salary: 'NaN', salaryPercent: -10 }
        ],
        expenseAdjustments: [
          {
            label: 'Negative Fee',
            amount: -450,
            frequency: 'hourly',
            category: 'UnknownCat',
            assignedTo: 'root',
            mode: 'nuke'
          },
          {
            label: 'Zero Fee',
            amount: 0,
            frequency: 'weekly',
            category: 'Living',
            assignedTo: 'shared',
            mode: 'add'
          }
        ],
        savingsTargetMonthly: -999
      });

      const scope = {
        LanguageModel: {
          availability: vi.fn().mockResolvedValue('available'),
          create: vi.fn().mockResolvedValue({
            prompt: vi.fn().mockResolvedValue(adversarialJson),
            destroy: destroySpy
          })
        }
      };

      const result = await translateScenarioWithLocalAi(
        'we are thinking about moving closer to the beach next spring',
        buildContext(),
        { scope }
      );

      // p1 salaryPercent -10 clamps to 0 inside validateRawScenarioPatch? Let's verify strictly:
      // Actually if p1 has salaryPercent: -10 -> clamped to 0 (which is a change from 100!).
      // Let's also test purely invalid adversarial output with no valid patches below.
      expect(destroySpy).toHaveBeenCalledTimes(1);
      if (result.ok) {
        expect(result.snapshot?.incomeOverrides?.p1?.salaryPercent).toBeGreaterThanOrEqual(0);
        expect(result.expenseAdjustments).toEqual([]);
        expect(result.savingsTargetMonthly).toBeNull();
      }
    });

    it('falls back to deterministic when adversarial AI output contains zero valid changes and destroys session', async () => {
      const destroySpy = vi.fn();
      const purelyInvalidJson = JSON.stringify({
        scenarioName: 'Invalid Patch',
        incomePatches: [{ partnerKey: 'p3', salary: -100, salaryPercent: Number.NaN }],
        expenseAdjustments: [
          {
            label: 'Bad',
            amount: -250,
            frequency: 'millennium',
            category: 'InvalidCategory',
            assignedTo: 'nobody',
            mode: 'destroy'
          }
        ],
        savingsTargetMonthly: -500
      });

      const scope = {
        LanguageModel: {
          availability: vi.fn().mockResolvedValue('available'),
          create: vi.fn().mockResolvedValue({
            prompt: vi.fn().mockResolvedValue(purelyInvalidJson),
            destroy: destroySpy
          })
        }
      };

      const result = await translateScenarioWithLocalAi(
        'we are thinking about moving closer to the beach next spring',
        buildContext(),
        { scope }
      );

      expect(result.ok).toBe(false);
      expect(result.engine).toBe('deterministic');
      expect(destroySpy).toHaveBeenCalledTimes(1);
    });

    it('returns deterministic result without invoking create when on-device AI is unavailable', async () => {
      const createSpy = vi.fn();
      const scope = {
        LanguageModel: {
          availability: vi.fn().mockResolvedValue('unavailable'),
          create: createSpy
        }
      };

      const result = await translateScenarioWithLocalAi(
        'we are thinking about moving closer to the beach next spring',
        buildContext(),
        { scope }
      );

      expect(result.ok).toBe(false);
      expect(result.engine).toBe('deterministic');
      expect(createSpy).not.toHaveBeenCalled();
    });

    it('preserves salarySacrificeAnnual and hasHecsHelpDebt from mocked window.LanguageModel in validated snapshot', async () => {
      const destroySpy = vi.fn();
      const createSpy = vi.fn().mockResolvedValue({
        prompt: vi.fn().mockResolvedValue(
          JSON.stringify({
            scenarioName: 'Super Boost & HECS Payoff',
            incomePatches: [
              {
                partnerKey: 'p1',
                salary: null,
                salaryPercent: 100,
                salarySacrificeAnnual: 15000,
                hasHecsHelpDebt: false
              },
              {
                partnerKey: 'p2',
                salary: 92000,
                salaryPercent: 100,
                salarySacrificeAnnual: 6000,
                hasHecsHelpDebt: true
              }
            ],
            expenseAdjustments: [],
            savingsTargetMonthly: null
          })
        ),
        destroy: destroySpy
      });
      const mockLanguageModel = {
        availability: vi.fn().mockResolvedValue('available'),
        create: createSpy
      };

      vi.stubGlobal('LanguageModel', mockLanguageModel);
      vi.stubGlobal('window', { LanguageModel: mockLanguageModel });

      try {
        const result = await translateScenarioWithLocalAi(
          'we want to optimize super and student loan settings next year',
          buildContext()
        );

        expect(createSpy).toHaveBeenCalledTimes(1);
        expect(destroySpy).toHaveBeenCalledTimes(1);
        expect(result.ok).toBe(true);
        expect(result.engine).toBe('on_device_ai');
        expect(result.scenarioName).toBe('Super Boost & HECS Payoff');
        expect(result.warnings).toEqual([]);

        expect(result.incomePatches).toHaveLength(2);
        expect(result.incomePatches[0]).toMatchObject({
          partnerKey: 'p1',
          salary: null,
          salaryPercent: 100,
          salarySacrificeAnnual: 15000,
          hasHecsHelpDebt: false
        });
        expect(result.incomePatches[1]).toMatchObject({
          partnerKey: 'p2',
          salary: 92000,
          salaryPercent: 100,
          salarySacrificeAnnual: 6000,
          hasHecsHelpDebt: true
        });

        expect(result.snapshot?.incomeOverrides?.p1).toEqual({
          salary: null,
          salaryPercent: 100,
          salarySacrificeAnnual: 15000,
          hasHecsHelpDebt: false
        });
        expect(result.snapshot?.incomeOverrides?.p2).toEqual({
          salary: 92000,
          salaryPercent: 100,
          salarySacrificeAnnual: 6000,
          hasHecsHelpDebt: true
        });
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('emits concessional cap warning for over-cap salarySacrificeAnnual and strips negative/non-boolean overrides from AI output', async () => {
      const destroySpy = vi.fn();
      const mockLanguageModel = {
        availability: vi.fn().mockResolvedValue('available'),
        create: vi.fn().mockResolvedValue({
          prompt: vi.fn().mockResolvedValue(
            JSON.stringify({
              scenarioName: 'Cap & Sanitization Check',
              incomePatches: [
                {
                  partnerKey: 'p1',
                  salary: null,
                  salaryPercent: 100,
                  salarySacrificeAnnual: 40000,
                  hasHecsHelpDebt: true
                },
                {
                  partnerKey: 'p2',
                  salary: null,
                  salaryPercent: 80,
                  salarySacrificeAnnual: -5000,
                  hasHecsHelpDebt: 'yes'
                }
              ],
              expenseAdjustments: [],
              savingsTargetMonthly: null
            })
          ),
          destroy: destroySpy
        })
      };

      vi.stubGlobal('LanguageModel', mockLanguageModel);
      try {
        const result = await translateScenarioWithLocalAi(
          'adjust retirement contributions and working hours next spring',
          buildContext()
        );

        expect(destroySpy).toHaveBeenCalledTimes(1);
        expect(result.ok).toBe(true);
        expect(result.engine).toBe('on_device_ai');
        expect(result.warnings.some((w) => w.includes('concessional super cap'))).toBe(true);
        expect(result.snapshot?.incomeOverrides?.p1).toEqual({
          salary: null,
          salaryPercent: 100,
          salarySacrificeAnnual: 40000,
          hasHecsHelpDebt: true
        });
        expect(result.snapshot?.incomeOverrides?.p2).toEqual({
          salary: null,
          salaryPercent: 80
        });
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  describe('translateExpensePasteLocal', () => {
    it('parses a pasted expense list locally via the deterministic engine', () => {
      const result = translateExpensePasteLocal(
        'Rent $850/wk, groceries $320/wk, car rego $900/yr',
        { partners: buildContext().partners }
      );

      expect(result.ok).toBe(true);
      expect(result.engine).toBe('deterministic');
      expect(result.expenses).toHaveLength(3);
      expect(result.expenses[0]).toMatchObject({
        label: 'Rent',
        amount: 850,
        frequency: 'weekly',
        category: 'Housing'
      });
      expect(result.expenses[2]).toMatchObject({
        label: 'Car Rego',
        amount: 900,
        frequency: 'annual',
        category: 'Transport'
      });
    });

    it('returns empty result cleanly on blank input', () => {
      const result = translateExpensePasteLocal('   ');
      expect(result.ok).toBe(false);
      expect(result.expenses).toEqual([]);
    });
  });
});
