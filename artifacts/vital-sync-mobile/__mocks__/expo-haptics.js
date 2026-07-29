'use strict';

module.exports = {
  __esModule: true,
  isAvailableAsync: jest.fn().mockResolvedValue(false),
  impactAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium', Heavy: 'Heavy' },
};
