import { StyleSheet, TextInput, Text, TextInputProps, View } from 'react-native';

type Props = TextInputProps & {
    label: string;
    error?: string;
}

export function AuthField({ label, error, style, ...rest} : Props) {
    return (
        <View style={styles.field}>
            <Text style={styles.label}>{label}</Text>
            <TextInput
                accessibilityLabel={label}
                placeholderTextColor="#999"
                style={[styles.input, !!error && styles.inputError, style]}
                {...rest}
            />
            {error && <Text style={styles.error}>{error}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: '500' },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 10, padding: 14, fontSize: 16 },
  inputError: { borderColor: '#b3261e' },
  error: { color: '#b3261e', fontSize: 13 },
});