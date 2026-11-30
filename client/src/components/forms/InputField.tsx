import React, { InputHTMLAttributes, ReactNode } from 'react';

interface InputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  icon?: ReactNode;
  helperText?: string;
}

export const InputField: React.FC<InputFieldProps> = ({
  id,
  label,
  error,
  icon,
  helperText,
  className = '',
  ...props
}) => {
  return (
    <div className="form-group">
      <label htmlFor={id} className="form-label">
        {label}
      </label>
      <div className="input-wrapper">
        {icon && <span className="input-icon">{icon}</span>}
        <input
          id={id}
          className={`form-input ${icon ? 'has-icon' : ''} ${error ? 'has-error' : ''} ${className}`}
          {...props}
        />
      </div>
      {error && <span className="form-field-error">{error}</span>}
      {helperText && !error && <span className="form-helper-text">{helperText}</span>}
    </div>
  );
};
