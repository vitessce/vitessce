import React from 'react';

type EmptyMessageProps = {
  visible: boolean;
  message: string;
};

export default function EmptyMessage(props: EmptyMessageProps) {
  const {
    visible,
    message,
  } = props;
  return visible ? (
    <div>{message}</div>
  ) : null;
}
