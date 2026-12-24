/* eslint-disable no-param-reassign */
// Adapted from https://github.com/hejmsdz/use-hash-param/blob/3fd6818/src/index.js
import { useState, useEffect, useCallback } from 'react';

export type HashParamType = 'string' | 'string-array' | 'boolean';
export type HashParamValue = string | string[] | boolean | null | undefined;

const getHashSearchParams = (location: Location): [string, URLSearchParams] => {
  const hash = location.hash.slice(1);
  const [prefix, query] = hash.split('?');

  return [prefix, new URLSearchParams(query)];
};

const getHashParam = (key: string, location = window.location) => {
  // eslint-disable-next-line no-unused-vars
  const [_, searchParams] = getHashSearchParams(location);
  return searchParams.get(key);
};

const getAllHashParams = (key: string, location = window.location) => {
  // eslint-disable-next-line no-unused-vars
  const [_, searchParams] = getHashSearchParams(location);
  return searchParams.getAll(key);
};

const getTypedHashParam = (key: string, varType: HashParamType): HashParamValue => {
  if (varType === 'string-array') {
    return getAllHashParams(key);
  }
  const val = getHashParam(key);
  let typedVal: HashParamValue = val;
  if (varType === 'boolean') {
    try {
      typedVal = JSON.parse(String(val));
    } catch (e) {
      typedVal = false;
    }
  }
  return typedVal;
};

const setHashParam = (key: string, value: unknown, location = window.location) => {
  const [prefix, searchParams] = getHashSearchParams(location);

  if (typeof value === 'undefined' || value === '') {
    searchParams.delete(key);
  } else {
    searchParams.set(key, String(value));
  }

  const search = searchParams.toString();
  location.hash = search ? `${prefix}?${search}` : prefix;
};

// There is no "pushState" or "replaceState" event on the
// window, only a "popstate" event. We can add our own
// pushState and replaceState events by wrapping the
// methods of the window.history object and dispatching
// as custom events.
// Reference: https://stackoverflow.com/a/25673911
const wrapHistoryMethod = (methodName: 'pushState' | 'replaceState') => {
  const orig = window.history[methodName];
  (window.history as WrappedHistory).wrapped = true;
  return function wrapped(this: History, ...args: Parameters<History['pushState']>) {
    const rv = orig.apply(this, args);
    window.dispatchEvent(new Event(methodName));
    return rv;
  };
};

type WrappedHistory = History & { wrapped?: boolean };

export const useHashParam = (
  key: string, defaultValue: HashParamValue, varType: HashParamType,
) => {
  const [innerValue, setInnerValue] = useState(getTypedHashParam(key, varType));

  useEffect(() => {
    let unmounted = false;

    if (window.history && !(window.history as WrappedHistory).wrapped) {
      window.history.pushState = wrapHistoryMethod('pushState');
    }

    const handleHashChange = () => {
      if (unmounted) {
        return;
      }
      const nextValue = getTypedHashParam(key, varType);
      setInnerValue(nextValue);
    };
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('pushState', handleHashChange);
    return () => {
      unmounted = true;
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('pushState', handleHashChange);
    };
  }, [key, varType]);

  const setValue = useCallback((value: unknown) => {
    if (typeof value === 'function') {
      setHashParam(key, value(getHashParam(key)));
    } else {
      setHashParam(key, value);
    }
  }, [key]);

  return [innerValue === undefined ? defaultValue : innerValue, setValue] as const;
};

export const useSetHashParams = () => (
  values: Record<string, unknown>, location = window.location,
) => {
  const [prefix, searchParams] = getHashSearchParams(location);

  Object.entries(values).forEach(([key, value]) => {
    if (typeof value === 'undefined' || value === '') {
      searchParams.delete(key);
    } else {
      searchParams.set(key, String(value));
    }
  });

  const search = searchParams.toString();
  location.hash = search ? `${prefix}?${search}` : prefix;
};
