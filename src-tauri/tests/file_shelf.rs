use azureripple_lib::file_shelf::build_hdrop_payload;

#[test]
fn build_hdrop_payload_encodes_dropfiles_header_and_double_null_utf16_paths() {
    let paths = vec![
        r"C:\Temp\first.png".to_string(),
        r"D:\资料\second.txt".to_string(),
    ];
    let bytes = build_hdrop_payload(&paths);

    // DROPFILES header is 20 bytes: pFiles = 20, pt = (0,0), fNC = 0, fWide = 1
    assert!(bytes.len() > 20);
    assert_eq!(u32::from_le_bytes(bytes[0..4].try_into().unwrap()), 20);
    assert_eq!(i32::from_le_bytes(bytes[16..20].try_into().unwrap()), 1);

    // Decode UTF-16LE body after header
    let units: Vec<u16> = bytes[20..]
        .chunks_exact(2)
        .map(|chunk| u16::from_le_bytes([chunk[0], chunk[1]]))
        .collect();

    // Must end with double null terminator (end of last path + end of list)
    assert!(units.len() >= 2);
    assert_eq!(units[units.len() - 1], 0);
    assert_eq!(units[units.len() - 2], 0);

    // Split by single null into paths
    let decoded: Vec<String> = units[..units.len() - 1]
        .split(|&u| u == 0)
        .filter(|slice| !slice.is_empty())
        .map(String::from_utf16_lossy)
        .collect();
    assert_eq!(decoded, paths);
}
