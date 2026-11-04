import { Component } from 'react';

/**
 * If something in here breaks, it's gone, and the rest of the page carries on. (Without
 * this, React takes the whole page down for one broken part.) `instead` goes in its place.
 */
export default class Safe extends Component {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch(error) {
    console.error('A part of the page broke, and was left out:', error);
  }
  render() {
    return this.state.broken ? (this.props.instead ?? null) : this.props.children;
  }
}
