'use strict';

const React = require('react');

const Svg = ({ children }) => React.createElement('svg', null, children);
const Path = (props) => React.createElement('path', props);

module.exports = {
  __esModule: true,
  default: Svg,
  Svg,
  Path,
};
